export function isCharacterOwnedBy(character, user) {
  const characterOwnerId = character?.userId;
  const userId = user?.id;
  if (characterOwnerId === null || characterOwnerId === undefined || userId === null || userId === undefined) {
    return false;
  }

  const ownerKey = String(characterOwnerId).trim();
  const userKey = String(userId).trim();
  return ownerKey.length > 0 && userKey.length > 0 && ownerKey === userKey;
}