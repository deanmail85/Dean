import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildConversationId,
  buildMarketplaceUrlSearch,
  countUnreadConversations,
  evaluatePasswordStrength,
  filterAndSortListings,
  formatPrice,
  formatRelativeTime,
  getInitials,
  isConversationUnread,
  isValidEmail,
  isValidFirestoreId,
  parseMarketplaceUrlParams,
  validateListingInput,
  validateSignInInput,
  validateSignUpInput,
} from './validation';
import { isValidListingImageDataUrl } from './imageUpload';
import { MarketplaceListing } from '../types/marketplace';

test('validateSignUpInput catches missing name, invalid email, short password, mismatch, and unchecked terms', () => {
  const errors = validateSignUpInput({
    displayName: 'A',
    email: 'not-an-email',
    password: '123',
    confirmPassword: '456',
    country: 'Jordan',
    city: 'Amman',
    termsAccepted: false,
  });

  assert.ok(errors.displayName);
  assert.ok(errors.email);
  assert.ok(errors.password);
  assert.ok(errors.confirmPassword);
  assert.ok(errors.termsAccepted);
});

test('validateSignUpInput passes for valid email registration payload', () => {
  const errors = validateSignUpInput({
    displayName: 'Nadia Haddad',
    email: 'nadia@example.com',
    password: 'StrongPassword99!',
    confirmPassword: 'StrongPassword99!',
    country: 'Lebanon',
    city: 'Beirut',
    termsAccepted: true,
  });

  assert.deepEqual(errors, {});
});

test('validateSignInInput enforces valid email and non-empty password', () => {
  assert.ok(validateSignInInput({ email: 'bad', password: '' }).email);
  assert.ok(validateSignInInput({ email: 'bad', password: '' }).password);
  assert.deepEqual(validateSignInInput({ email: 'user@domain.com', password: 'secret' }), {});
});

test('validateListingInput enforces title, description, price bounds, and fulfillment', () => {
  const invalid = validateListingInput({
    title: 'Hi',
    description: 'No',
    priceUsd: -10,
    negotiable: true,
    category: 'electronics',
    condition: 'good',
    country: 'Syria',
    city: 'Damascus',
    deliveryAvailable: false,
    handToHand: false,
    imagePreset: 'electronics',
  });
  assert.ok(invalid.title);
  assert.ok(invalid.description);
  assert.ok(invalid.priceUsd);
  assert.ok(invalid.fulfillment);

  const valid = validateListingInput({
    title: 'Sony WH-1000XM5 Headphones',
    description: 'Used gently for 3 months in original carrying case.',
    priceUsd: 210,
    negotiable: true,
    category: 'electronics',
    condition: 'like_new',
    country: 'Jordan',
    city: 'Amman',
    deliveryAvailable: true,
    handToHand: true,
    imagePreset: 'electronics',
  });
  assert.deepEqual(valid, {});
});

test('formatPrice converts USD to regional currencies cleanly', () => {
  assert.equal(formatPrice(0, 'USD', 'en'), 'Free');
  assert.equal(formatPrice(0, 'USD', 'ar'), 'مجاني');
  assert.equal(formatPrice(680, 'USD'), '$680');
  assert.equal(formatPrice(100, 'JOD'), '71 JOD');
  assert.equal(formatPrice(100, 'IQD'), '131,000 IQD');
});

test('isValidFirestoreId and buildConversationId enforce safe regex bounds', () => {
  assert.equal(isValidFirestoreId('user_123-abc'), true);
  assert.equal(isValidFirestoreId('bad$id!!'), false);
  assert.equal(isValidFirestoreId('a'.repeat(129)), false);
  assert.equal(isValidFirestoreId(buildConversationId('seed-sofa-01', 'uid_999')), true);
});

test('filterAndSortListings filters by region, city, min/max price, category, and sorts accurately', () => {
  const sample: MarketplaceListing[] = [
    {
      id: 'l1',
      sellerId: 's1',
      sellerName: 'Rami',
      title: 'Sofa',
      description: 'Leather sofa',
      priceUsd: 680,
      negotiable: true,
      category: 'furniture',
      condition: 'like_new',
      country: 'Lebanon',
      city: 'Beirut',
      deliveryAvailable: false,
      handToHand: true,
      status: 'active',
      imagePreset: 'sofa',
      createdAtMs: 1000,
      isSeed: true,
    },
    {
      id: 'l2',
      sellerId: 's2',
      sellerName: 'Sami',
      title: 'PS5 Console',
      description: 'With two controllers',
      priceUsd: 365,
      negotiable: false,
      category: 'games',
      condition: 'good',
      country: 'Syria',
      city: 'Damascus',
      deliveryAvailable: true,
      handToHand: true,
      status: 'active',
      imagePreset: 'ps5',
      createdAtMs: 2000,
      isSeed: true,
    },
    {
      id: 'l3',
      sellerId: 's3',
      sellerName: 'Hana',
      title: 'Dining Table',
      description: 'Solid walnut dining table',
      priceUsd: 495,
      negotiable: true,
      category: 'furniture',
      condition: 'good',
      country: 'Syria',
      city: 'Aleppo',
      deliveryAvailable: false,
      handToHand: true,
      status: 'active',
      imagePreset: 'table',
      createdAtMs: 3000,
      isSeed: true,
    },
  ];

  const syriaDamascus = filterAndSortListings(sample, {
    region: 'Syria',
    city: 'Damascus',
    category: 'all',
    searchQuery: '',
    deliveryOnly: false,
    handToHandOnly: false,
    under400: false,
    verifiedOnly: false,
    sort: 'best',
  });
  assert.equal(syriaDamascus.length, 1);
  assert.equal(syriaDamascus[0].id, 'l2');

  const priceWindow = filterAndSortListings(sample, {
    region: 'All',
    city: 'All',
    category: 'all',
    searchQuery: '',
    deliveryOnly: false,
    handToHandOnly: false,
    under400: false,
    verifiedOnly: false,
    minPriceUsd: 400,
    maxPriceUsd: 600,
    sort: 'price_asc',
  });
  assert.equal(priceWindow.length, 1);
  assert.equal(priceWindow[0].id, 'l3');

  const asc = filterAndSortListings(sample, {
    region: 'All',
    category: 'all',
    searchQuery: '',
    deliveryOnly: false,
    handToHandOnly: false,
    under400: false,
    verifiedOnly: false,
    sort: 'price_asc',
  });
  assert.equal(asc[0].id, 'l2');
  assert.equal(asc[1].id, 'l3');
  assert.equal(asc[2].id, 'l1');
});

test('isConversationUnread and countUnreadConversations detect unread messages accurately', () => {
  const threads = [
    {
      buyerId: 'u1',
      sellerId: 'u2',
      lastSenderId: 'u2',
      buyerLastReadAtMs: 1000,
      sellerLastReadAtMs: 2000,
      updatedAtMs: 2000,
    },
    {
      buyerId: 'u1',
      sellerId: 'u3',
      lastSenderId: 'u1',
      buyerLastReadAtMs: 3000,
      sellerLastReadAtMs: 0,
      updatedAtMs: 3000,
    },
    {
      buyerId: 'u4',
      sellerId: 'u1',
      lastSenderId: 'u4',
      buyerLastReadAtMs: 4000,
      sellerLastReadAtMs: 4000,
      updatedAtMs: 4000,
    },
  ];

  assert.equal(isConversationUnread(threads[0], 'u1'), true);
  assert.equal(isConversationUnread(threads[0], 'u2'), false);
  assert.equal(isConversationUnread(threads[1], 'u1'), false);
  assert.equal(isConversationUnread(threads[1], 'u3'), true);
  assert.equal(isConversationUnread(threads[2], 'u1'), false);
  assert.equal(countUnreadConversations(threads, 'u1'), 1);
});

test('formatRelativeTime and URL param helpers work cleanly in EN and AR', () => {
  const now = 1_700_000_000_000;
  assert.equal(formatRelativeTime(now - 20_000, 'en', now), 'Just now');
  assert.equal(formatRelativeTime(now - 20_000, 'ar', now), 'الآن');
  assert.equal(formatRelativeTime(now - 5 * 60_000, 'en', now), '5m ago');
  assert.equal(formatRelativeTime(now - 26 * 3600_000, 'en', now), 'Yesterday');

  const query = buildMarketplaceUrlSearch({
    listingId: 'seed-cognac-sofa',
    region: 'Jordan',
    city: 'Amman',
    category: 'electronics',
    searchQuery: 'macbook',
    minPrice: '200',
    maxPrice: '900',
  });
  const parsed = parseMarketplaceUrlParams(query);
  assert.equal(parsed.listingId, 'seed-cognac-sofa');
  assert.equal(parsed.region, 'Jordan');
  assert.equal(parsed.city, 'Amman');
  assert.equal(parsed.category, 'electronics');
  assert.equal(parsed.searchQuery, 'macbook');
  assert.equal(parsed.minPrice, '200');
  assert.equal(parsed.maxPrice, '900');

  // Invalid city for selected region safely resets to All
  const invalidCity = parseMarketplaceUrlParams('?region=Jordan&city=Beirut&listing=bad$id');
  assert.equal(invalidCity.city, 'All');
  assert.equal(invalidCity.listingId, null);
});

test('isValidListingImageDataUrl enforces image prefix and max size', () => {
  assert.equal(isValidListingImageDataUrl('data:image/webp;base64,UklGRh4AAABXRUJQVlA4'), true);
  assert.equal(isValidListingImageDataUrl('javascript:alert(1)'), false);
  assert.equal(isValidListingImageDataUrl('data:image/jpeg;base64,' + 'A'.repeat(145000)), false);
});

test('password strength, email helper, and initials produce deterministic results', () => {
  assert.equal(isValidEmail('dean.mail85@gmail.com'), true);
  assert.equal(isValidEmail('invalid@'), false);
  assert.equal(evaluatePasswordStrength('12345').label, 'weak');
  assert.equal(evaluatePasswordStrength('StrongPass2026!').label, 'strong');
  assert.equal(getInitials('Tariq Mansour'), 'TM');
  assert.equal(getInitials('Layla'), 'LA');
});
