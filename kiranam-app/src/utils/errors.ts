// Supabase/RN surface raw, technical strings (`TypeError: Network request
// failed`, `AuthRetryableFetchError: ...`, or a raw Postgres constraint
// violation like `duplicate key value violates unique constraint
// "profiles_phone_key"`) straight from the fetch/DB layer — fine for logs,
// meaningless (or alarming) to a donor. Anything else (e.g. "Invalid login
// credentials") already comes from Supabase in human language, so it's
// passed through unchanged. Every call site that surfaces an error string
// from a Supabase call to the UI (Alert.alert, inline field errors, toasts)
// should route it through this first — see errors.test.ts-adjacent call
// sites across the app.
// Friendly messages for everything a person might run into. Rule: nothing
// technical (stack traces, exception names, HTTP codes, database wording,
// JSON) ever reaches the screen — the real reason goes to console.error for
// debugging, the person gets plain words they can act on. Safe to call more
// than once: a message that is already friendly comes back unchanged.
//
// What's covered, top to bottom:
//   • no internet / connection dropped / timed out
//   • sign-in code wrong or expired, too many code requests, wait N seconds
//   • phone number rejected, account not found / sign-ups closed
//   • session expired (JWT / refresh token)
//   • WhatsApp code sender (Send SMS hook) failures
//   • duplicate phone / email, any other raw database error
//   • Edge Function wrapper errors, server errors (5xx), raw Response dumps
//   • anything else that still looks technical → generic message
export const GENERIC_ERROR = 'Something went wrong on our end. Please try again in a moment.';
export const NETWORK_ERROR = "Couldn't reach the server. Check your internet connection and try again.";

function logged(message: string, friendly: string): string {
  console.error('[friendlyError]', message);
  return friendly;
}

export function friendlyError(message: string | null | undefined): string {
  if (!message || !String(message).trim()) return GENERIC_ERROR;
  message = String(message);

  // Network: RN / iOS / Android / browser wordings for "couldn't connect".
  if (
    /network request failed|failed to fetch|fetch failed|fetch error|load failed|network connection was lost|internet connection appears to be offline|not connected to the internet|network is unreachable|could not connect to the server|connection (was )?(reset|refused|closed|abort)|socket|ECONN|ENOTFOUND|EAI_AGAIN|AuthRetryableFetchError|NSURLErrorDomain/i.test(
      message,
    )
  ) {
    return logged(message, NETWORK_ERROR);
  }
  if (/timed? ?out|timeout|aborted|AbortError/i.test(message)) {
    return logged(message, 'This is taking too long. Check your internet connection and try again.');
  }

  // Sign-in codes (Supabase Auth phone OTP).
  if (/token has expired or is invalid|otp[_ ]expired|invalid otp|otp.*(invalid|incorrect)|verification code.*(invalid|expired)/i.test(message)) {
    return logged(message, "That code isn't right or has expired. Check it, or tap Resend code.");
  }
  const wait = message.match(/only request this (?:after|once every) (\d+) seconds?/i);
  if (wait) return logged(message, `Please wait ${wait[1]} seconds before asking for another code.`);
  if (/rate limit|too many requests|over_sms_send_rate_limit|over_request_rate_limit|status:? ?429/i.test(message)) {
    return logged(message, 'Too many attempts. Please wait a few minutes and try again.');
  }
  if (/invalid phone|phone number.*(invalid|format)|unsupported phone provider|sms_send_failed/i.test(message)) {
    return logged(message, "That phone number doesn't look right. Check it and try again.");
  }
  if (/signups? not allowed|user not found|no user/i.test(message)) {
    return logged(message, 'We couldn’t find an account for this number. Check the number and try again.');
  }

  // Session.
  if (/jwt expired|invalid jwt|jwt|refresh token|session.*(expired|missing|not found)|not signed in|auth session missing|status:? ?401|unauthori[sz]ed/i.test(message)) {
    return logged(message, 'Your session has expired. Please sign in again.');
  }

  // Supabase Auth reports a failed Send SMS Hook (our WhatsApp OTP sender) as
  // "Unexpected status code returned from hook: <status>". 429 is our own OTP
  // rate limit; 502 is WhatsApp refusing the send; anything else is a
  // server-side fault.
  const hook = message.match(/status code returned from hook:?\s*(\d{3})/i);
  if (hook) {
    if (hook[1] === '429') return logged(message, 'Too many code requests. Please wait a while and try again.');
    if (hook[1] === '502') return logged(message, "We couldn't send the code on WhatsApp. Check the number and try again.");
    return logged(message, "Couldn't send the code right now. Please try again in a moment.");
  }

  // A phone/email already claimed by another account — actionable.
  if (/duplicate key value violates unique constraint "profiles_phone_key"/i.test(message)) {
    return logged(message, 'This phone number is already registered to an account. Try logging in instead.');
  }
  if (/duplicate key value violates unique constraint "profiles_email_key"/i.test(message)) {
    return logged(message, 'This email is already in use on another account.');
  }

  // Anything else that is plumbing, not prose: raw Postgres/PostgREST errors,
  // the Edge Function wrapper, raw Response dumps, server errors, native
  // exceptions, stack traces, JSON.
  if (
    /violates .* constraint|duplicate key value|relation ".*" does not exist|column ".*" does not exist|permission denied|row-level security|PGRST\d+|sqlstate|syntax error|database error/i.test(message) ||
    /edge function returned a non-2xx status code|non-2xx|status code|(?:status|http):? ?5\d\d|internal server error|bad gateway|service unavailable/i.test(message) ||
    /exception|TypeError|ReferenceError|SyntaxError|RangeError|undefined is not|null is not|cannot read propert|is not a function|\[object |\.swift|\.java\b|\.kt\b|\.m:\d|\bat [\w$.]+ \(|^\s*[{[]/i.test(message)
  ) {
    return logged(message, GENERIC_ERROR);
  }

  return message;
}

// supabase.functions.invoke()'s `error` is a FunctionsHttpError whose
// `.message` is always the same generic "non-2xx status code" wrapper —
// the function's own JSON body (`{ error: "..." }`, written by every
// Kiranam Edge Function on a failure response) lives on `error.context`,
// a Response object. Best-effort unwraps that for a more specific,
// already-human-written reason; falls back to the generic message
// (still cleaned up by friendlyError's catch-all above) if anything about
// that shape isn't as expected.
// react-native-razorpay rejects checkout with a plain object, not an Error
// instance — shape varies (flat `{ code, description }`, or a whole native
// failure payload one level deeper under `error`), and `description` is
// sometimes itself another JSON blob rather than human text. Never trust
// it blindly; only use a candidate that reads like real prose, and default
// to a safe generic message otherwise.
export function getRazorpayCheckoutErrorMessage(err: unknown): string {
  const e = err as Record<string, unknown> | null | undefined;
  const inner = e?.error && typeof e.error === 'object' ? (e.error as Record<string, unknown>) : e;
  const looksLikeProse = (value: unknown): value is string =>
    typeof value === 'string' && !!value.trim() && value.trim() !== 'undefined' && !value.trim().startsWith('{');

  for (const candidate of [inner?.description, inner?.reason, e?.description]) {
    if (looksLikeProse(candidate)) return friendlyError(candidate);
  }
  if (e?.code === 'PAYMENT_CANCELLED' || inner?.code === 'PAYMENT_CANCELLED') {
    return 'Autopay setup was cancelled.';
  }
  return 'The payment authorization could not be completed. Please try again or use a different payment method.';
}

export async function getEdgeFunctionErrorMessage(error: unknown): Promise<string> {
  const fallback = error instanceof Error ? error.message : GENERIC_ERROR;
  const context = (error as { context?: unknown } | null)?.context;
  if (!context || typeof context !== 'object' || !('json' in context)) return friendlyError(fallback);
  try {
    const body = await (context as Response).json();
    if (body && typeof body.error === 'string') return friendlyError(body.error);
  } catch {
    // Response body already consumed, not JSON, etc. — fall back below.
  }
  return friendlyError(fallback);
}
