// These scripts execute as single commands on Redis, including across serverless instances.
// Arguments are passed separately (never interpolated into the Lua source).
export const REGISTER = `
if redis.call('EXISTS', KEYS[1]) ~= 0 then return 0 end
local count = redis.call('INCR', KEYS[2])
local role = count == 1 and 'admin' or 'user'
local user = cjson.encode({email=ARGV[1], passwordHash=ARGV[2], createdAt=tonumber(ARGV[3]), role=role})
redis.call('SET', KEYS[1], user)
redis.call('SADD', KEYS[3], ARGV[1])
return count == 1 and 1 or 2`;

// Positive: new usage (including in-flight requests); negative: current usage, no slot granted.
export const RESERVE = `
local used = tonumber(redis.call('GET', KEYS[1]) or '0')
if used >= tonumber(ARGV[1]) then return -used end
used = redis.call('INCR', KEYS[1])
if used == 1 then redis.call('EXPIRE', KEYS[1], ARGV[2]) end
return used`;

// Only invoked once by the owner of a failed reservation, on the original day's key.
export const RELEASE = `
local used = tonumber(redis.call('GET', KEYS[1]) or '0')
if used > 0 then return redis.call('DECR', KEYS[1]) end
return 0`;
