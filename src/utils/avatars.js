import avatarFiles from 'virtual:avatars';

export const AVATAR_LIST =
  Array.isArray(avatarFiles) && avatarFiles.length > 0
    ? avatarFiles
    : ['/avatars/avatar-1.png'];

export const DEFAULT_AVATAR = AVATAR_LIST[0] || '/avatars/avatar-1.png';

export function resolveAvatarUrl(avatarPath) {
  if (avatarPath && AVATAR_LIST.includes(avatarPath)) {
    return avatarPath;
  }
  return DEFAULT_AVATAR;
}
