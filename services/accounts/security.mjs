import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export function credentials(input, registering = false) {
  const username = typeof input?.username === 'string' ? input.username.trim().toLowerCase() : '';
  const password = input?.password;
  if (!/^[a-z0-9_]{3,32}$/.test(username))
    throw new ApiError(400, '用户名须为 3–32 位字母、数字或下划线。');
  // Registration and password changes use the new policy. Existing passwords still work.
  if (typeof password !== 'string' || password.length < 1 || password.length > 128)
    throw new ApiError(400, '请输入有效密码。');
  if (registering && !/^(?=.*[0-9])(?=.*[\p{Lu}\p{Ll}\p{P}\p{S}]).{7,128}$/u.test(password))
    throw new ApiError(400, '7–128 位，须含数字，并含大写字母、小写字母或特殊符号中的至少一种。');
  return { username, password };
}
export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const key = await derive(password, salt, 64, options);
  return `scrypt$32768$8$3$${salt}$${key.toString('hex')}`;
}
export async function verifyPassword(password, encoded) {
  const parts = String(encoded).split('$');
  if (
    parts.length !== 6 ||
    parts.slice(0, 4).join('$') !== 'scrypt$32768$8$3' ||
    !/^[a-f0-9]{32}$/.test(parts[4]) ||
    !/^[a-f0-9]{128}$/.test(parts[5])
  )
    return false;
  const key = await derive(password, parts[4], 64, options);
  return timingSafeEqual(key, Buffer.from(parts[5], 'hex'));
}
export const tokenHash = (token) => createHash('sha256').update(token).digest('hex');
export const sessionToken = () => randomBytes(32).toString('hex');
export function equalSecret(actual, expected) {
  if (typeof actual !== 'string' || typeof expected !== 'string' || expected.length < 32)
    return false;
  const a = Buffer.from(actual),
    b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
export const isProtectedAdmin = (user) => user?.username?.toLowerCase() === 'admin';
export function authorizeRoleChange(actor, target, nextRole, adminCount) {
  if (actor?.role !== 'admin') throw new ApiError(403, '只有管理员可以分配权限。');
  if (!['member', 'editor', 'admin'].includes(nextRole)) throw new ApiError(400, '权限类型无效。');
  if (!target) throw new ApiError(404, '账号不存在。');
  if (isProtectedAdmin(target)) throw new ApiError(403, 'admin 为固定管理员，不能修改权限。');
  if (target.role === 'admin' && nextRole !== 'admin' && adminCount <= 1)
    throw new ApiError(409, '至少需要保留一位管理员。');
}
export function authorizeUserDeletion(actor, target, adminCount) {
  if (actor?.role !== 'admin') throw new ApiError(403, '只有管理员可以删除用户。');
  if (!target) throw new ApiError(404, '账号不存在。');
  if (isProtectedAdmin(target)) throw new ApiError(403, 'admin 为固定管理员，不能删除。');
  if (actor.id === target.id) throw new ApiError(409, '不能删除当前登录账号。');
  if (target.role === 'admin' && adminCount <= 1)
    throw new ApiError(409, '至少需要保留一位管理员。');
}
