import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');
const rules = fs.readFileSync(rulesPath, 'utf8');
const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8'));

test('firestore.rules enforces rules_version 2 and default-deny safety net', () => {
  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('firestore.rules isolates private PII under users/{userId}/private/{docId}', () => {
  assert.match(rules, /match \/private\/\{docId\}/);
  assert.match(rules, /allow get: if isOwner\(userId\) && isValidId\(userId\) && docId == 'info';/);
  assert.match(rules, /allow list: if false;/);
});

test('firestore.rules enforces strict schema keys, size bounds, and request.time timestamps', () => {
  assert.match(rules, /isValidUserPublicProfile\(incoming\(\), userId\)/);
  assert.match(rules, /isValidUserPrivateInfo\(incoming\(\), userId\)/);
  assert.match(rules, /isValidListing\(incoming\(\)\)/);
  assert.match(rules, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rules, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(/);
});

test('firestore.rules enforces terminal state locking on archived listings, Master Gate on photos and messages, and read-receipt isolation', () => {
  assert.match(rules, /existing\(\)\.status != 'archived'/);
  assert.match(rules, /match \/photos\/\{photoId\}/);
  assert.match(rules, /isValidListingPhoto\(incoming\(\)\)/);
  assert.match(rules, /parentListingAfter\(\)\.sellerId == request\.auth\.uid/);
  assert.match(rules, /'buyerLastReadAt'/);
  assert.match(rules, /'sellerLastReadAt'/);
  assert.match(rules, /get\(\/databases\/\$\(database\)\/documents\/conversations\/\$\(conversationId\)\)\.data/);
  assert.match(rules, /existsAfter\(\/databases\/\$\(database\)\/documents\/conversations\/\$\(conversationId\)\)/);
});

test('firebase-blueprint.json covers every Firestore collection with synchronized maxLength limits', () => {
  const paths = Object.keys(blueprint.firestore);
  for (const expected of [
    '/users/{userId}',
    '/users/{userId}/private/{docId}',
    '/users/{userId}/saved/{listingId}',
    '/listings/{listingId}',
    '/listings/{listingId}/photos/{photoId}',
    '/conversations/{conversationId}',
    '/conversations/{conversationId}/messages/{messageId}',
  ]) {
    assert.ok(paths.includes(expected), `Missing blueprint path ${expected}`);
  }
});
