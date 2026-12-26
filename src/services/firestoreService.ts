import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  AuthProviderType,
  ChatMessageItem,
  ConversationThread,
  CountryCode,
  CurrencyCode,
  LanguageCode,
  ListingFormInput,
  MarketplaceListing,
  SCHEMA_LIMITS,
  UserPrivateInfo,
  UserPublicProfile,
} from '../types/marketplace';
import { isValidListingImageDataUrl } from '../utils/imageUpload';
import {
  buildConversationId,
  isValidFirestoreId,
  sanitizeString,
} from '../utils/validation';

const inFlightAccountSync = new Map<
  string,
  Promise<{ publicProfile: UserPublicProfile; privateInfo: UserPrivateInfo }>
>();

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) {
    return val.toMillis();
  }
  if (typeof val === 'number') return val;
  return Date.now();
}

function toOptionalMillis(val: unknown): number | undefined {
  if (val instanceof Timestamp) {
    return val.toMillis();
  }
  if (typeof val === 'number') return val;
  return undefined;
}

function mapListingDoc(id: string, data: Record<string, unknown>): MarketplaceListing {
  return {
    id,
    sellerId: String(data.sellerId),
    sellerName: String(data.sellerName),
    title: String(data.title),
    description: String(data.description),
    priceUsd: Number(data.priceUsd),
    negotiable: Boolean(data.negotiable),
    category: data.category as MarketplaceListing['category'],
    condition: data.condition as MarketplaceListing['condition'],
    country: data.country as MarketplaceListing['country'],
    city: String(data.city),
    deliveryAvailable: Boolean(data.deliveryAvailable),
    handToHand: Boolean(data.handToHand),
    status: data.status as MarketplaceListing['status'],
    imagePreset: String(data.imagePreset || 'electronics'),
    imageUrl:
      typeof data.imageUrl === 'string' && data.imageUrl.length > 0
        ? data.imageUrl
        : undefined,
    photoCount: typeof data.photoCount === 'number' ? data.photoCount : 0,
    verifiedSeller: true,
    createdAtMs: toMillis(data.createdAt),
    isSeed: false,
  };
}

function mapConversationDoc(id: string, data: Record<string, unknown>): ConversationThread {
  return {
    id,
    buyerId: String(data.buyerId),
    sellerId: String(data.sellerId),
    buyerName: String(data.buyerName),
    sellerName: String(data.sellerName),
    listingId: String(data.listingId),
    listingTitle: String(data.listingTitle),
    listingPriceUsd: Number(data.listingPriceUsd),
    lastMessage: String(data.lastMessage || ''),
    lastSenderId: typeof data.lastSenderId === 'string' ? data.lastSenderId : undefined,
    buyerLastReadAtMs: toOptionalMillis(data.buyerLastReadAt),
    sellerLastReadAtMs: toOptionalMillis(data.sellerLastReadAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

export async function fetchUserPublicProfile(uid: string): Promise<UserPublicProfile | null> {
  if (!isValidFirestoreId(uid)) return null;
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserPublicProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchUserAccount(uid: string): Promise<{
  publicProfile: UserPublicProfile | null;
  privateInfo: UserPrivateInfo | null;
}> {
  const publicPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/info`;
  try {
    const [pubSnap, privSnap] = await Promise.all([
      getDoc(doc(db, 'users', uid)),
      getDoc(doc(db, 'users', uid, 'private', 'info')),
    ]);
    return {
      publicProfile: pubSnap.exists() ? (pubSnap.data() as UserPublicProfile) : null,
      privateInfo: privSnap.exists() ? (privSnap.data() as UserPrivateInfo) : null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${publicPath} | ${privatePath}`);
  }
}

export async function createOrSyncUserAccount(params: {
  uid: string;
  displayName: string;
  email: string;
  country: CountryCode;
  city: string;
  authProvider: AuthProviderType;
  photoURL?: string;
  preferredCurrency: CurrencyCode;
  preferredLanguage: LanguageCode;
  termsAccepted: boolean;
}): Promise<{ publicProfile: UserPublicProfile; privateInfo: UserPrivateInfo }> {
  const existingSync = inFlightAccountSync.get(params.uid);
  if (existingSync) {
    return existingSync;
  }

  const syncPromise = (async () => {
    const publicRef = doc(db, 'users', params.uid);
    const privateRef = doc(db, 'users', params.uid, 'private', 'info');

    try {
      const safeName = sanitizeString(
        params.displayName || params.email.split('@')[0] || 'Member',
        SCHEMA_LIMITS.DISPLAY_NAME_MAX
      );
      const finalName = safeName.length >= 2 ? safeName : 'Member';
      const safeCity = sanitizeString(params.city || 'Amman', SCHEMA_LIMITS.CITY_MAX);
      const safeEmail = sanitizeString(params.email.toLowerCase(), SCHEMA_LIMITS.EMAIL_MAX);
      const safePhoto = sanitizeString(params.photoURL || '', SCHEMA_LIMITS.PHOTO_URL_MAX);

      await runTransaction(db, async (tx) => {
        const [existingPub, existingPriv] = await Promise.all([
          tx.get(publicRef),
          tx.get(privateRef),
        ]);

        if (!existingPub.exists()) {
          tx.set(publicRef, {
            uid: params.uid,
            displayName: finalName,
            country: params.country,
            city: safeCity,
            bio: '',
            authProvider: params.authProvider,
            photoURL: safePhoto,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const prevData = existingPub.data();
          tx.update(publicRef, {
            displayName:
              typeof prevData.displayName === 'string' && prevData.displayName.length >= 2
                ? prevData.displayName
                : finalName,
            photoURL: safePhoto || (typeof prevData.photoURL === 'string' ? prevData.photoURL : ''),
            updatedAt: serverTimestamp(),
          });
        }

        if (!existingPriv.exists()) {
          tx.set(privateRef, {
            uid: params.uid,
            email: safeEmail,
            termsAccepted: true,
            preferredCurrency: params.preferredCurrency,
            preferredLanguage: params.preferredLanguage,
            authProvider: params.authProvider,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.update(privateRef, {
            email: safeEmail,
            termsAccepted: true,
            updatedAt: serverTimestamp(),
          });
        }
      });

      const fetched = await fetchUserAccount(params.uid);
      return {
        publicProfile: fetched.publicProfile ?? {
          uid: params.uid,
          displayName: finalName,
          country: params.country,
          city: safeCity,
          bio: '',
          authProvider: params.authProvider,
          photoURL: safePhoto,
        },
        privateInfo: fetched.privateInfo ?? {
          uid: params.uid,
          email: safeEmail,
          termsAccepted: true,
          preferredCurrency: params.preferredCurrency,
          preferredLanguage: params.preferredLanguage,
          authProvider: params.authProvider,
        },
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${params.uid}`);
    }
  })();

  inFlightAccountSync.set(params.uid, syncPromise);
  try {
    return await syncPromise;
  } finally {
    inFlightAccountSync.delete(params.uid);
  }
}

export async function updateUserPublicProfileDoc(
  uid: string,
  updates: {
    displayName: string;
    country: CountryCode;
    city: string;
    bio: string;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: sanitizeString(updates.displayName, SCHEMA_LIMITS.DISPLAY_NAME_MAX),
      country: updates.country,
      city: sanitizeString(updates.city, SCHEMA_LIMITS.CITY_MAX),
      bio: sanitizeString(updates.bio, SCHEMA_LIMITS.BIO_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserPreferencesDoc(
  uid: string,
  updates: {
    preferredCurrency: CurrencyCode;
    preferredLanguage: LanguageCode;
  }
): Promise<void> {
  const path = `users/${uid}/private/info`;
  try {
    await updateDoc(doc(db, 'users', uid, 'private', 'info'), {
      preferredCurrency: updates.preferredCurrency,
      preferredLanguage: updates.preferredLanguage,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchActiveListings(): Promise<MarketplaceListing[]> {
  const path = 'listings';
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'active'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapListingDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchUserListings(uid: string): Promise<MarketplaceListing[]> {
  const path = 'listings';
  try {
    const q = query(
      collection(db, path),
      where('sellerId', '==', uid),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapListingDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchListingPhotos(listingId: string): Promise<string[]> {
  if (!isValidFirestoreId(listingId)) return [];
  const path = `listings/${listingId}/photos`;
  try {
    const q = query(collection(db, path), orderBy('order', 'asc'), limit(SCHEMA_LIMITS.MAX_LISTING_PHOTOS));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => String(d.data().dataUrl || ''))
      .filter((url) => url.length > 0);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createListingDoc(
  uid: string,
  sellerName: string,
  input: ListingFormInput
): Promise<MarketplaceListing> {
  const listingRef = doc(collection(db, 'listings'));
  const path = `listings/${listingRef.id}`;
  const cleanTitle = sanitizeString(input.title, SCHEMA_LIMITS.LISTING_TITLE_MAX);
  const cleanDesc = sanitizeString(input.description, SCHEMA_LIMITS.LISTING_DESC_MAX);
  const cleanCity = sanitizeString(input.city, SCHEMA_LIMITS.CITY_MAX);
  const cleanSeller = sanitizeString(sellerName || 'Member', SCHEMA_LIMITS.DISPLAY_NAME_MAX);
  const cleanPrice = Math.min(SCHEMA_LIMITS.PRICE_MAX, Math.max(0, Number(input.priceUsd) || 0));
  const cleanPreset = sanitizeString(input.imagePreset || input.category, 80);

  const validPhotos = (input.photos || [])
    .filter((p) => isValidListingImageDataUrl(p))
    .slice(0, SCHEMA_LIMITS.MAX_LISTING_PHOTOS);
  const coverImage = validPhotos[0] || '';

  try {
    const batch = writeBatch(db);
    batch.set(listingRef, {
      sellerId: uid,
      sellerName: cleanSeller.length >= 2 ? cleanSeller : 'Member',
      title: cleanTitle,
      description: cleanDesc,
      priceUsd: cleanPrice,
      negotiable: Boolean(input.negotiable),
      category: input.category,
      condition: input.condition,
      country: input.country,
      city: cleanCity,
      deliveryAvailable: Boolean(input.deliveryAvailable),
      handToHand: Boolean(input.handToHand),
      status: 'active',
      imagePreset: cleanPreset,
      imageUrl: coverImage,
      photoCount: validPhotos.length,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    validPhotos.forEach((dataUrl, idx) => {
      const photoRef = doc(db, 'listings', listingRef.id, 'photos', `photo_${idx}`);
      batch.set(photoRef, {
        sellerId: uid,
        dataUrl,
        order: idx,
        createdAt: serverTimestamp(),
      });
    });

    await batch.commit();

    return {
      id: listingRef.id,
      sellerId: uid,
      sellerName: cleanSeller.length >= 2 ? cleanSeller : 'Member',
      title: cleanTitle,
      description: cleanDesc,
      priceUsd: cleanPrice,
      negotiable: Boolean(input.negotiable),
      category: input.category,
      condition: input.condition,
      country: input.country,
      city: cleanCity,
      deliveryAvailable: Boolean(input.deliveryAvailable),
      handToHand: Boolean(input.handToHand),
      status: 'active',
      imagePreset: cleanPreset,
      imageUrl: coverImage || undefined,
      photoCount: validPhotos.length,
      verifiedSeller: true,
      createdAtMs: Date.now(),
      isSeed: false,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateListingDoc(
  uid: string,
  listingId: string,
  input: ListingFormInput,
  photosChanged: boolean
): Promise<Partial<MarketplaceListing>> {
  const path = `listings/${listingId}`;
  const cleanTitle = sanitizeString(input.title, SCHEMA_LIMITS.LISTING_TITLE_MAX);
  const cleanDesc = sanitizeString(input.description, SCHEMA_LIMITS.LISTING_DESC_MAX);
  const cleanCity = sanitizeString(input.city, SCHEMA_LIMITS.CITY_MAX);
  const cleanPrice = Math.min(SCHEMA_LIMITS.PRICE_MAX, Math.max(0, Number(input.priceUsd) || 0));
  const cleanPreset = sanitizeString(input.imagePreset || input.category, 80);

  const validPhotos = (input.photos || [])
    .filter((p) => isValidListingImageDataUrl(p))
    .slice(0, SCHEMA_LIMITS.MAX_LISTING_PHOTOS);

  try {
    const listingRef = doc(db, 'listings', listingId);
    const updatePayload: Record<string, unknown> = {
      title: cleanTitle,
      description: cleanDesc,
      priceUsd: cleanPrice,
      negotiable: Boolean(input.negotiable),
      category: input.category,
      condition: input.condition,
      country: input.country,
      city: cleanCity,
      deliveryAvailable: Boolean(input.deliveryAvailable),
      handToHand: Boolean(input.handToHand),
      imagePreset: cleanPreset,
      updatedAt: serverTimestamp(),
    };

    if (photosChanged) {
      updatePayload.imageUrl = validPhotos[0] || '';
      updatePayload.photoCount = validPhotos.length;

      const existingPhotosSnap = await getDocs(
        query(collection(db, 'listings', listingId, 'photos'), limit(10))
      );

      // Delete old photo docs first if any exist, then write new ones cleanly
      if (!existingPhotosSnap.empty) {
        const delBatch = writeBatch(db);
        existingPhotosSnap.docs.forEach((d) => delBatch.delete(d.ref));
        await delBatch.commit();
      }

      const writeB = writeBatch(db);
      writeB.update(listingRef, updatePayload);
      validPhotos.forEach((dataUrl, idx) => {
        const photoRef = doc(db, 'listings', listingId, 'photos', `photo_${idx}`);
        writeB.set(photoRef, {
          sellerId: uid,
          dataUrl,
          order: idx,
          createdAt: serverTimestamp(),
        });
      });
      await writeB.commit();
    } else {
      await updateDoc(listingRef, updatePayload);
    }

    return {
      title: cleanTitle,
      description: cleanDesc,
      priceUsd: cleanPrice,
      negotiable: Boolean(input.negotiable),
      category: input.category,
      condition: input.condition,
      country: input.country,
      city: cleanCity,
      deliveryAvailable: Boolean(input.deliveryAvailable),
      handToHand: Boolean(input.handToHand),
      imagePreset: cleanPreset,
      ...(photosChanged
        ? {
            imageUrl: validPhotos[0] || undefined,
            photoCount: validPhotos.length,
          }
        : {}),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markListingSoldDoc(listingId: string): Promise<void> {
  const path = `listings/${listingId}`;
  try {
    await updateDoc(doc(db, 'listings', listingId), {
      status: 'sold',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function relistListingDoc(listingId: string): Promise<void> {
  const path = `listings/${listingId}`;
  try {
    await updateDoc(doc(db, 'listings', listingId), {
      status: 'active',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteListingDoc(listingId: string): Promise<void> {
  const path = `listings/${listingId}`;
  try {
    const photosSnap = await getDocs(
      query(collection(db, 'listings', listingId, 'photos'), limit(10))
    );
    const batch = writeBatch(db);
    photosSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'listings', listingId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchSavedListingIds(uid: string): Promise<string[]> {
  const path = `users/${uid}/saved`;
  try {
    const q = query(collection(db, 'users', uid, 'saved'), where('uid', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function mergeGuestSavedListings(
  uid: string,
  guestIds: string[]
): Promise<string[]> {
  const existingIds = await fetchSavedListingIds(uid);
  const existingSet = new Set(existingIds);
  const toAdd = guestIds
    .filter((id) => isValidFirestoreId(id) && !existingSet.has(id))
    .slice(0, 30);

  if (toAdd.length === 0) {
    return existingIds;
  }

  try {
    const batch = writeBatch(db);
    for (const listingId of toAdd) {
      const ref = doc(db, 'users', uid, 'saved', listingId);
      batch.set(ref, {
        uid,
        listingId,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return [...existingIds, ...toAdd];
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/saved`);
  }
}

export async function toggleSavedListingDoc(
  uid: string,
  listingId: string,
  currentlySaved: boolean
): Promise<boolean> {
  const path = `users/${uid}/saved/${listingId}`;
  const ref = doc(db, 'users', uid, 'saved', listingId);
  try {
    if (currentlySaved) {
      await deleteDoc(ref);
      return false;
    }
    await setDoc(ref, {
      uid,
      listingId,
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(
      error,
      currentlySaved ? OperationType.DELETE : OperationType.CREATE,
      path
    );
  }
}

export function subscribeUserConversations(
  uid: string,
  onThreads: (threads: ConversationThread[]) => void
): () => void {
  const path = 'conversations';
  const buyerMap = new Map<string, ConversationThread>();
  const sellerMap = new Map<string, ConversationThread>();

  const emitMerged = () => {
    const combined = new Map<string, ConversationThread>();
    for (const [k, v] of buyerMap) combined.set(k, v);
    for (const [k, v] of sellerMap) combined.set(k, v);
    const sorted = Array.from(combined.values()).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
    onThreads(sorted);
  };

  const unsubBuyer = onSnapshot(
    query(collection(db, path), where('buyerId', '==', uid), limit(30)),
    (snap) => {
      buyerMap.clear();
      for (const d of snap.docs) {
        buyerMap.set(d.id, mapConversationDoc(d.id, d.data() as Record<string, unknown>));
      }
      emitMerged();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, `${path}(buyer)`);
    }
  );

  const unsubSeller = onSnapshot(
    query(collection(db, path), where('sellerId', '==', uid), limit(30)),
    (snap) => {
      sellerMap.clear();
      for (const d of snap.docs) {
        sellerMap.set(d.id, mapConversationDoc(d.id, d.data() as Record<string, unknown>));
      }
      emitMerged();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, `${path}(seller)`);
    }
  );

  return () => {
    unsubBuyer();
    unsubSeller();
  };
}

export async function markConversationRead(
  conversationId: string,
  role: 'buyer' | 'seller'
): Promise<void> {
  const path = `conversations/${conversationId}`;
  try {
    await updateDoc(
      doc(db, 'conversations', conversationId),
      role === 'buyer'
        ? { buyerLastReadAt: serverTimestamp() }
        : { sellerLastReadAt: serverTimestamp() }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function sendListingMessage(params: {
  listing: MarketplaceListing;
  buyerId: string;
  buyerName: string;
  text: string;
}): Promise<ConversationThread> {
  const convId = buildConversationId(params.listing.id, params.buyerId);
  const convRef = doc(db, 'conversations', convId);
  const msgRef = doc(collection(db, 'conversations', convId, 'messages'));
  const cleanText = sanitizeString(params.text, SCHEMA_LIMITS.MESSAGE_MAX);
  const cleanLastMsg = sanitizeString(cleanText, SCHEMA_LIMITS.LAST_MESSAGE_MAX);
  const cleanBuyerName = sanitizeString(params.buyerName || 'Member', SCHEMA_LIMITS.DISPLAY_NAME_MAX);
  const cleanSellerName = sanitizeString(params.listing.sellerName || 'Seller', SCHEMA_LIMITS.DISPLAY_NAME_MAX);
  const cleanListingTitle = sanitizeString(params.listing.title, SCHEMA_LIMITS.LISTING_TITLE_MAX);
  const safeBuyer = cleanBuyerName.length >= 2 ? cleanBuyerName : 'Member';
  const safeSeller = cleanSellerName.length >= 2 ? cleanSellerName : 'Seller';

  try {
    await runTransaction(db, async (tx) => {
      const existing = await tx.get(convRef);
      if (!existing.exists()) {
        tx.set(convRef, {
          buyerId: params.buyerId,
          sellerId: params.listing.sellerId,
          buyerName: safeBuyer,
          sellerName: safeSeller,
          listingId: params.listing.id,
          listingTitle: cleanListingTitle,
          listingPriceUsd: params.listing.priceUsd,
          lastMessage: cleanLastMsg,
          lastSenderId: params.buyerId,
          buyerLastReadAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(convRef, {
          lastMessage: cleanLastMsg,
          lastSenderId: params.buyerId,
          buyerLastReadAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      tx.set(msgRef, {
        senderId: params.buyerId,
        senderName: safeBuyer,
        text: cleanText,
        createdAt: serverTimestamp(),
      });
    });

    const now = Date.now();
    return {
      id: convId,
      buyerId: params.buyerId,
      sellerId: params.listing.sellerId,
      buyerName: safeBuyer,
      sellerName: safeSeller,
      listingId: params.listing.id,
      listingTitle: cleanListingTitle,
      listingPriceUsd: params.listing.priceUsd,
      lastMessage: cleanLastMsg,
      lastSenderId: params.buyerId,
      buyerLastReadAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `conversations/${convId}`);
  }
}

export async function replyInConversation(params: {
  conversationId: string;
  senderId: string;
  senderName: string;
  senderRole: 'buyer' | 'seller';
  text: string;
}): Promise<void> {
  const convRef = doc(db, 'conversations', params.conversationId);
  const msgRef = doc(collection(db, 'conversations', params.conversationId, 'messages'));
  const cleanText = sanitizeString(params.text, SCHEMA_LIMITS.MESSAGE_MAX);
  const cleanSender = sanitizeString(params.senderName || 'Member', SCHEMA_LIMITS.DISPLAY_NAME_MAX);

  try {
    const batch = writeBatch(db);
    const readField =
      params.senderRole === 'buyer'
        ? { buyerLastReadAt: serverTimestamp() }
        : { sellerLastReadAt: serverTimestamp() };

    batch.update(convRef, {
      lastMessage: sanitizeString(cleanText, SCHEMA_LIMITS.LAST_MESSAGE_MAX),
      lastSenderId: params.senderId,
      ...readField,
      updatedAt: serverTimestamp(),
    });
    batch.set(msgRef, {
      senderId: params.senderId,
      senderName: cleanSender.length >= 2 ? cleanSender : 'Member',
      text: cleanText,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `conversations/${params.conversationId}/messages`);
  }
}

export function subscribeConversationMessages(
  conversationId: string,
  onMessages: (messages: ChatMessageItem[]) => void
): () => void {
  const path = `conversations/${conversationId}/messages`;
  const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items: ChatMessageItem[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          senderId: String(data.senderId),
          senderName: String(data.senderName),
          text: String(data.text),
          createdAtMs: toMillis(data.createdAt),
        };
      });
      onMessages(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}
