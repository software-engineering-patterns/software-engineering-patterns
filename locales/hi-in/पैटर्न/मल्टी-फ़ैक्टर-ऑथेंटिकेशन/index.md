---
title: मल्टी-फ़ैक्टर ऑथेंटिकेशन
slug: मल्टी-फ़ैक्टर-ऑथेंटिकेशन
category: security
kind: pattern
summary: एक login को प्रमाणित मानने से पहले कम से कम दो स्वतंत्र प्रकार के साक्ष्य (कुछ जो आप जानते हैं, रखते हैं, या हैं) से प्रमाण माँगें।
aliases:
  - बहु-कारक प्रमाणीकरण
  - मल्टी-फ़ैक्टर ऑथेंटिकेशन
  - एमएफ़ए
  - द्वि-कारक प्रमाणीकरण
  - स्टेप-अप प्रमाणीकरण
  - Multi-Factor Authentication
  - MFA
  - Two-Factor Authentication
  - 2FA
  - Step-Up Authentication
tags:
  - authentication
  - identity
  - account-security
related:
  - सॉल्टेड-पासवर्ड-हैशिंग
  - सिंगल-साइन-ऑन
  - फ़ेडरेटेड-आइडेंटिटी
  - ज़ीरो-ट्रस्ट-आर्किटेक्चर
  - डिफ़ेंस-इन-डेप्थ
  - रेट-लिमिटिंग
  - ऑडिट-ट्रेल
  - api-की
---
# मल्टी-फ़ैक्टर ऑथेंटिकेशन

## सारांश

Multi-factor authentication (MFA) एक व्यक्ति से दो या अधिक स्वतंत्र प्रकार के साक्ष्य से यह सिद्ध करने को कहता है कि वे कौन हैं: कुछ जो वे जानते हैं (एक password), कुछ जो उनके पास है (एक फ़ोन, एक security key), या कुछ जो वे हैं (एक उंगली की छाप)। एक हमलावर जो एक कारक चुराता है, जैसे एक breach से एक password, फिर भी login नहीं कर सकता। सबसे मज़बूत रूप प्रमाण को वास्तविक website से भी बाँधते हैं, जो phishing को विफल करता है।

## अन्य नाम

द्वि-कारक प्रमाणीकरण (two-factor authentication, 2FA) जब ठीक दो कारक उपयोग किए जाते हैं। स्टेप-अप प्रमाणीकरण (step-up authentication) जब एक दूसरा कारक केवल संवेदनशील क्रियाओं के लिए माँगा जाता है। द्वि-चरण सत्यापन (two-step verification) एक संबंधित शब्द है, लेकिन एक ही प्रकार के दो चरण (दो passwords) बहु-कारक नहीं हैं।

## उद्देश्य

account अधिग्रहण के लिए एक साथ कई स्वतंत्र चीज़ों से समझौता करना आवश्यक बनाएँ, ताकि सबसे आम विफलता (एक चुराया या अनुमानित password) एक उपयोगकर्ता का प्रतिरूपण करने के लिए अब पर्याप्त न रहे।

## समस्या

आप एक payroll platform चलाते हैं। हर ग्राहक का administrator एक email पते और password से login करता है और हर कर्मचारी के लिए बैंक खाते के विवरण बदल सकता है। एक सोमवार, तीन administrators रिपोर्ट करते हैं कि वेतन अपरिचित खातों में गया। आपके logs नए देशों से सही passwords उपयोग करते हुए सफल logins दिखाते हैं। आपके किसी भी सिस्टम का breach नहीं हुआ: administrators ने वे passwords फिर से उपयोग किए जो एक असंबंधित shopping site से लीक हुए थे, और हमलावरों ने उन जोड़ों को आपके login पृष्ठ पर आज़माया। यह [credential stuffing](https://en.wikipedia.org/wiki/Credential_stuffing) है, और यह काम करता है क्योंकि एक password एक अकेला, कॉपी करने योग्य secret है।

बेहतर password नियम इसे ठीक नहीं करते। उपयोगकर्ता passwords फिर से उपयोग करते हैं, phish होते हैं, और उन्हें नक़ली login पृष्ठों में टाइप करते हैं। rate limiting अनुमान लगाने को धीमा करती है, लेकिन पहली कोशिश में एक सही password आसानी से निकल जाता है। आपको login को किसी ऐसी चीज़ पर निर्भर करना है जो केवल password रखने वाले हमलावर के पास नहीं है।

## संदर्भ और प्रभावी कारक

- **passwords बड़े पैमाने पर लीक होते हैं।** breach संग्रहों में अरबों credentials हैं, और पुन: उपयोग आम है। आप नियंत्रित नहीं कर सकते कि उपयोगकर्ता दूसरी sites पर क्या करते हैं।
- **phishing सस्ता है।** एक विश्वसनीय नक़ली login पृष्ठ एक password, और अक्सर एक one-time code भी, पकड़ता है और दोनों को real time में आगे भेजता है।
- **घर्षण logins की लागत है।** हर अतिरिक्त कदम कुछ उपयोगकर्ता खोता है और support tickets बनाता है, विशेष रूप से पुनर्प्राप्ति अनुरोध।
- **devices खो जाते हैं।** फ़ोन बदले जाते हैं, security keys गुम होती हैं, और पुनर्प्राप्ति वह जगह है जहाँ कई MFA योजनाएँ सबसे कमज़ोर हैं।
- **कारक शक्ति में भिन्न हैं।** SMS codes को [SIM swap](https://en.wikipedia.org/wiki/SIM_swap_scam) हमलों द्वारा पकड़ा या मोड़ा जा सकता है। app-उत्पन्न codes उसका विरोध करते हैं लेकिन फिर भी phish किए जा सकते हैं। site के origin से बँधे public-key authenticators phishing का विरोध करते हैं।
- **हर क्रिया समान जोखिम नहीं रखती।** एक वेतन पर्ची पढ़ना और बैंक विवरण बदलना अलग आश्वासन स्तरों के योग्य हैं।

## समाधान

प्रमाणीकरण को तब तक साक्ष्य एकत्र करने के रूप में मानें जब तक session आवश्यक आश्वासन स्तर तक न पहुँच जाए। पहले कारक (आमतौर पर password, [सॉल्टेड पासवर्ड हैशिंग](../सॉल्टेड-पासवर्ड-हैशिंग/) की तरह एक hash के विरुद्ध जाँचा) के बाद, server एक पूर्ण session जारी नहीं करता। यह एक अल्पकालिक, सीमित “लंबित” स्थिति जारी करता है जिसका उपयोग केवल एक दूसरा कारक पूरा करने के लिए किया जा सकता है। केवल जब एक दूसरा, स्वतंत्र कारक सत्यापित होता है तब server एक session जारी करता है जो उपयोग किए कारकों और प्रमाणीकरण के समय से चिह्नित होता है।

सामान्य दूसरे कारक, कमज़ोर से मज़बूत तक:

- **SMS या voice one-time codes।** व्यापक रूप से उपलब्ध, लेकिन अवरोधन और SIM swaps के प्रति असुरक्षित। NIST SP 800-63B उन्हें एक प्रतिबंधित authenticator के रूप में वर्गीकृत करता है।
- **समय-आधारित one-time passwords (TOTP)।** एक authenticator app एक साझा secret और वर्तमान समय से एक छह-अंकीय code निकालता है, जैसा RFC 6238 में परिभाषित है। offline काम करता है और SIM swap का विरोध करता है, लेकिन एक phishing site code आगे भेज सकती है।
- **Push अनुमोदन।** server एक पंजीकृत app को एक prompt भेजता है। सुविधाजनक, लेकिन उपयोगकर्ताओं को बार-बार के prompts से थकाया जा सकता है (“MFA fatigue”), इसलिए number matching जोड़ें।
- **Public-key authenticators।** [WebAuthn](https://en.wikipedia.org/wiki/WebAuthn) (FIDO2, passkeys सहित) उपयोग करने वाली security keys और platform authenticators एक server challenge को site के origin तक सीमित एक private key से हस्ताक्षरित करते हैं। एक phishing domain एक ऐसा हस्ताक्षर प्राप्त करता है जिसका वह उपयोग नहीं कर सकता, जो इन्हें phishing प्रतिरोधी बनाता है।

प्रतिभागी हैं:

- **उपयोगकर्ता और authenticators**: व्यक्ति और वे devices या secrets जो साक्ष्य उत्पन्न करते हैं।
- **सत्यापक**: login सर्विस जो हर कारक जाँचती है और ट्रैक करती है कि कौन से संतुष्ट हुए हैं।
- **नामांकन सर्विस**: एक ताज़ा प्रमाणीकरण के पीछे, authenticators पंजीकृत करती है और पुनर्प्राप्ति codes उत्पन्न करती है।
- **Session जारीकर्ता**: sessions जारी करता है जो प्रमाणीकरण विधियाँ और समय दर्ज करते हैं, ताकि आगे का कोड step-up माँग सके।
- **पुनर्प्राप्ति प्रक्रिया**: उन उपयोगकर्ताओं के लिए पथ जो एक कारक खो देते हैं, जो कम से कम उतनी मज़बूत होनी चाहिए जितने कारकों को यह दरकिनार करती है।

## संरचना

```mermaid
stateDiagram-v2
    [*] --> Anonymous
    Anonymous --> PasswordVerified: correct password
    Anonymous --> Anonymous: wrong password (rate limited)
    PasswordVerified --> Authenticated: valid second factor
    PasswordVerified --> Anonymous: timeout or too many failures
    Authenticated --> StepUpRequired: sensitive action, auth too old
    StepUpRequired --> Authenticated: fresh second factor
```

एक उपयोगकर्ता गुमनाम शुरू करता है। एक सही password उन्हें एक मध्यवर्ती स्थिति में ले जाता है जो एक दूसरा कारक प्रस्तुत करने के अधिकार के अलावा कुछ नहीं देती, और वह स्थिति मिनटों में समाप्त हो जाती है। एक वैध दूसरा कारक एक पूर्ण session उत्पन्न करता है जो दर्ज करता है कि कौन से कारक कब उपयोग किए गए। बाद में, बैंक विवरण बदलने जैसा एक संवेदनशील operation जाँचता है कि प्रमाणीकरण कितना ताज़ा है और, अगर यह बहुत पुराना है, तो उपयोगकर्ता को एक step-up से भेजता है जो फिर एक कारक माँगता है।

## उदाहरण

यह उदाहरण Node.js built-ins के साथ दूसरे कारक के रूप में TOTP लागू करता है। यह RFC 6238 के अनुसार codes निकालता है, किसी भी दिशा में घड़ी विचलन का एक समय चरण स्वीकार करता है, और एक ही code दो बार स्वीकार करने से इनकार करता है, जिसकी RFC 6238 सिफ़ारिश करता है।

```typescript
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const STEP_SECONDS = 30;
const DIGITS = 6;

function hotp(secret: Buffer, counter: bigint): string {
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(counter);
  const digest = createHmac("sha1", secret).update(message).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary = digest.readUInt32BE(offset) & 0x7fffffff;
  return (binary % 10 ** DIGITS).toString().padStart(DIGITS, "0");
}

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function base32(bytes: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31];
  return out;
}

export interface TotpEnrollment {
  secret: Buffer;     // store encrypted at rest
  lastUsedStep: bigint;
}

export function enrollTotp(issuer: string, account: string) {
  const secret = randomBytes(20);
  const label = encodeURIComponent(`${issuer}:${account}`);
  const uri = `otpauth://totp/${label}?secret=${base32(secret)}&issuer=${encodeURIComponent(issuer)}`;
  return { enrollment: { secret, lastUsedStep: -1n } satisfies TotpEnrollment, provisioningUri: uri };
}

export function verifyTotp(enrollment: TotpEnrollment, code: string, nowMs = Date.now()): bigint | null {
  if (!/^\d{6}$/.test(code)) return null;
  const current = BigInt(Math.floor(nowMs / 1000 / STEP_SECONDS));
  for (const drift of [0n, -1n, 1n]) {
    const step = current + drift;
    if (step <= enrollment.lastUsedStep) continue; // replay protection
    const expected = Buffer.from(hotp(enrollment.secret, step));
    if (timingSafeEqual(expected, Buffer.from(code))) return step;
  }
  return null;
}
```

login प्रवाह password चरण और दूसरे-कारक चरण को अलग रखता है, लंबित स्थिति पर प्रयासों को सीमित करता है, और दर्ज करता है कि session कैसे प्रमाणित हुआ ताकि संवेदनशील operations एक हाल के दूसरे कारक की माँग कर सकें।

```typescript
interface PendingLogin { userId: string; expiresAt: number; attempts: number }
interface Session { userId: string; methods: ("pwd" | "otp")[]; authTime: number }

declare const users: {
  verifyPassword(email: string, password: string): Promise<string | null>;
  totpFor(userId: string): Promise<TotpEnrollment | null>;
  saveLastUsedStep(userId: string, step: bigint): Promise<void>;
};
declare const pending: Map<string, PendingLogin>;
declare const audit: (event: string, userId: string) => void;

const PENDING_TTL_MS = 5 * 60_000;
const MAX_OTP_ATTEMPTS = 5;
const STEP_UP_MAX_AGE_MS = 10 * 60_000;

export async function startLogin(email: string, password: string) {
  const userId = await users.verifyPassword(email, password);
  if (!userId) return { ok: false as const };
  const loginId = randomBytes(16).toString("base64url");
  pending.set(loginId, { userId, expiresAt: Date.now() + PENDING_TTL_MS, attempts: 0 });
  return { ok: true as const, loginId, next: "totp" as const };
}

export async function completeLogin(loginId: string, code: string): Promise<Session | null> {
  const state = pending.get(loginId);
  if (!state || state.expiresAt < Date.now()) return null;
  if (++state.attempts > MAX_OTP_ATTEMPTS) {
    pending.delete(loginId);
    audit("mfa.locked", state.userId);
    return null;
  }
  const enrollment = await users.totpFor(state.userId);
  const step = enrollment ? verifyTotp(enrollment, code) : null;
  if (step === null) return null;

  await users.saveLastUsedStep(state.userId, step);
  pending.delete(loginId);
  audit("mfa.success", state.userId);
  return { userId: state.userId, methods: ["pwd", "otp"], authTime: Date.now() };
}

export function requireRecentMfa(session: Session): void {
  const fresh = Date.now() - session.authTime <= STEP_UP_MAX_AGE_MS;
  if (!session.methods.includes("otp") || !fresh) {
    throw new Error("step_up_required"); // client re-prompts for a code
  }
}

// Usage: changing payout details requires a recent second factor.
export async function updateBankAccount(session: Session, iban: string) {
  requireRecentMfa(session);
  // ...persist the new IBAN and notify the user through a separate channel
}
```

ध्यान दें कि लंबित स्थिति क्या नहीं करती: यह एक session नहीं है, यह डेटा नहीं पढ़ सकती, और यह पाँच मिनट या पाँच ग़लत codes के बाद समाप्त हो जाती है। `lastUsedStep` सहेजना कंधे के ऊपर से एक code देखने वाले हमलावर को उसी 30-सेकंड खिड़की में इसे फिर से उपयोग करने से रोकता है। phishing प्रतिरोध के लिए, आप TOTP के साथ WebAuthn जोड़ेंगे; इसका server पक्ष एक challenge और origin पर हस्ताक्षर सत्यापित करता है, जो हाथ से करने के बजाय एक अनुरक्षित library से सबसे अच्छा किया जाता है।

## कब उपयोग करें

- कोई भी account जो पैसे स्थानांतरित कर सकता है, भुगतान बदल सकता है, संवेदनशील व्यक्तिगत डेटा पढ़ सकता है, या दूसरे accounts प्रशासित कर सकता है।
- email, source control, cloud consoles, VPNs, और production सिस्टमों तक कार्यबल पहुँच।
- उपभोक्ता applications जहाँ credential stuffing एक ज्ञात जोखिम है, कम से कम एक विकल्प के रूप में दिया और प्रोत्साहनों से प्रोत्साहित किया।
- पासवर्ड बदलने, भुगतानकर्ता जोड़ने, या डेटा export करने जैसी उच्च-जोखिम क्रियाओं से पहले step-up प्रमाणीकरण के रूप में।
- जब अनुपालन ढाँचे इसकी माँग करते हैं, जैसे cardholder data environments तक प्रशासनिक पहुँच के लिए PCI DSS।

## कब उपयोग न करें

- machine-to-machine कॉलों के लिए। programs एक फ़ोन नहीं ले जा सकते; इसके बजाय [म्यूचुअल TLS](../म्यूचुअल-tls/), workload पहचान, या सीमित [API की](../api-की/) उपयोग करें।
- जब आप पहले से [सिंगल साइन-ऑन](../सिंगल-साइन-ऑन/) या [फ़ेडरेटेड आइडेंटिटी](../फ़ेडरेटेड-आइडेंटिटी/) के ज़रिए login एक identity provider को सौंपते हैं। हर application में एक दूसरा, अलग prompt जोड़ने के बजाय provider पर MFA लागू करें।
- पहले से मज़बूती से प्रमाणित session के हर अनुरोध पर। बार-बार के prompts उपयोगकर्ताओं को बिना सोचे अनुमोदन करना सिखाते हैं।
- उच्च-मूल्य accounts के लिए केवल-SMS MFA के रूप में, जहाँ SIM swap और अवरोधन इसे बहुत कमज़ोर बनाते हैं। इसके बजाय app-आधारित या phishing-प्रतिरोधी कारक दें।
- इससे पहले कि आपके पास एक ठोस पुनर्प्राप्ति प्रक्रिया हो। एक कमज़ोर “मुझे एक reset link email करें” bypass के साथ MFA ज़्यादातर दिखावा है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| अकेले चुराए या फिर से उपयोग किए passwords अब accounts पर कब्ज़ा नहीं करते | login और नामांकन पर अतिरिक्त घर्षण, मापने योग्य गिरावट के साथ |
| phishing-प्रतिरोधी कारक real-time relay हमलों को विफल करते हैं | account पुनर्प्राप्ति कठिन हो जाती है और नया हमला लक्ष्य बन जाती है |
| step-up आपको प्रति क्रिया आश्वासन को जोखिम से मिलाने देता है | अधिक गतिशील भाग: नामांकन, device प्रबंधन, backup codes |
| नियामकों, बीमाकर्ताओं, और ग्राहकों द्वारा व्यापक रूप से मान्यता प्राप्त | SMS और push कारकों में ज्ञात कमज़ोरियाँ हैं जिन्हें उपयोगकर्ता शायद न समझें |
| प्रमाणीकरण विधि और समय audit योग्य session तथ्य बन जाते हैं | खोए devices और बाहर बंद उपयोगकर्ताओं के साथ support लागत बढ़ती है |

केंद्रीय तनाव आश्वासन और उपयोगिता के बीच है, और यह पुनर्प्राप्ति में सबसे तीव्रता से सामने आता है। हर कारक जिसे एक उपयोगकर्ता खो सकता है उसे वापस अंदर आने का एक रास्ता चाहिए, और जो भी वह रास्ता है वह पूरी योजना की प्रभावी शक्ति बन जाता है। इसलिए मज़बूत MFA का मतलब है कई authenticators का नामांकन, [सॉल्टेड पासवर्ड हैशिंग](../सॉल्टेड-पासवर्ड-हैशिंग/) के साथ संग्रहीत एकल-उपयोग पुनर्प्राप्ति codes, और बाक़ी के लिए एक मानव-सत्यापित fallback डिज़ाइन करना, जबकि रोज़मर्रा के पथ को इतना छोटा रखना कि लोग इसके इर्द-गिर्द रास्ते न खोजें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **दोनों कारकों पर rate limit लगाएँ।** छह-अंकीय codes के केवल दस लाख मान हैं। प्रति लंबित login और प्रति account प्रयासों को सीमित करें, और किनारे पर [रेट लिमिटिंग](../रेट-लिमिटिंग/) लागू करें।
- **phishing-प्रतिरोधी कारकों को प्राथमिकता दें।** पहले WebAuthn security keys और passkeys दें, दूसरे TOTP, और केवल एक fallback के रूप में SMS।
- **TOTP secrets सुरक्षित करें।** वे साझा secrets हैं, इसलिए उन्हें विश्राम में encrypt करें, उदाहरण के लिए [एनवेलप एन्क्रिप्शन](../एनवेलप-एन्क्रिप्शन/) से, और नामांकन के बाद उन्हें फिर कभी न दिखाएँ।
- **कारक बदलने के लिए पुन: प्रमाणीकरण माँगें।** एक authenticator जोड़ना या हटाना स्वयं एक संवेदनशील क्रिया है जिसे एक ताज़ा दूसरा कारक और उपयोगकर्ता को एक सूचना चाहिए।
- **push के लिए number matching उपयोग करें।** उपयोगकर्ता से login screen पर दिखाई संख्या app में टाइप करवाएँ, जो अंधे अनुमोदन को विफल करता है।
- **विधियाँ दर्ज करें।** प्रमाणीकरण विधियाँ और समय session में रखें (OpenID Connect `amr` और `auth_time` claims उपयोग करता है) ताकि सर्विसें step-up लागू कर सकें।
- **एक इंजेक्ट करने योग्य घड़ी से परखें।** TOTP समय पर निर्भर है, इसलिए 30-सेकंड चरणों में sleep करने के बजाय tests में `nowMs` पास करें।
- **हर कारक घटना को log करें** एक [ऑडिट ट्रेल](../ऑडिट-ट्रेल/) में: नामांकन, हटाना, विफलताएँ, और lockouts।

## ज्ञात उपयोग

- गूगल, माइक्रोसॉफ़्ट, ऐपल, और गिटहब accounts दूसरे कारकों के रूप में TOTP apps, security keys, और passkeys का समर्थन करते हैं।
- गिटहब ने platform पर कोड प्रकाशित करने वाले योगदानकर्ताओं के लिए द्वि-कारक प्रमाणीकरण अनिवार्य किया, इसे 2023 से लागू करते हुए।
- माइक्रोसॉफ़्ट Entra ID, ओक्टा, और Auth0 जैसे identity providers conditional access policies देते हैं जो जोखिम और संसाधन के आधार पर MFA माँगती हैं।
- एडब्ल्यूएस administrators को policy शर्तों के ज़रिए console sign-in और विशिष्ट API क्रियाओं के लिए MFA माँगने देता है।

## संबंधित पैटर्न

- [सॉल्टेड पासवर्ड हैशिंग](../सॉल्टेड-पासवर्ड-हैशिंग/): पहले कारक को विश्राम में सुरक्षित करता है; MFA उपयोग में इसकी चोरी से सुरक्षा करता है।
- [सिंगल साइन-ऑन](../सिंगल-साइन-ऑन/): login को केंद्रीकृत करता है ताकि MFA एक बार, identity provider पर लागू हो।
- [फ़ेडरेटेड आइडेंटिटी](../फ़ेडरेटेड-आइडेंटिटी/): MFA सहित प्रमाणीकरण को एक भरोसेमंद बाहरी provider को सौंपता है।
- [ज़ीरो ट्रस्ट आर्किटेक्चर](../ज़ीरो-ट्रस्ट-आर्किटेक्चर/): हर पहुँच के लिए मज़बूत, लगातार मूल्यांकित प्रमाणीकरण माँगता है।
- [डिफ़ेंस इन डेप्थ](../डिफ़ेंस-इन-डेप्थ/): MFA एक परत है; यह निगरानी, rate limits, या least privilege का स्थान नहीं लेता।
- [रेट लिमिटिंग](../रेट-लिमिटिंग/): छोटे one-time codes के विरुद्ध अनुमान लगाने को सीमित करता है।
- [ऑडिट ट्रेल](../ऑडिट-ट्रेल/): जाँच के लिए नामांकन और प्रमाणीकरण घटनाएँ दर्ज करता है।
- [API की](../api-की/): मशीन-credential समकक्ष, जो मानव कारक उपयोग नहीं कर सकता।

## संदर्भ और आगे पढ़ने के लिए

- National Institute of Standards and Technology, *Digital Identity Guidelines: Authentication and Authenticator Management*, NIST SP 800-63B-4, 2025। <https://doi.org/10.6028/NIST.SP.800-63B-4>
- National Institute of Standards and Technology, *Digital Identity Guidelines: Authentication and Lifecycle Management*, NIST SP 800-63B, 2017। <https://pages.nist.gov/800-63-3/sp800-63b.html>
- OWASP Cheat Sheet Series, “Multifactor Authentication Cheat Sheet”। <https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html>
- OWASP Cheat Sheet Series, “Authentication Cheat Sheet”। <https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html>
- D. M'Raihi, S. Machani, M. Pei, और J. Rydell, “TOTP: Time-Based One-Time Password Algorithm”, RFC 6238, IETF, 2011। <https://www.rfc-editor.org/rfc/rfc6238>
- D. M'Raihi, M. Bellare, F. Hoornaert, D. Naccache, और O. Ranen, “HOTP: An HMAC-Based One-Time Password Algorithm”, RFC 4226, IETF, 2005। <https://www.rfc-editor.org/rfc/rfc4226>
- W3C, “Web Authentication: An API for accessing Public Key Credentials, Level 2”, W3C Recommendation, 2021। <https://www.w3.org/TR/webauthn-2/>
- CISA, “Implementing Phishing-Resistant MFA”, तथ्य पत्रक, 2022। <https://www.cisa.gov/sites/default/files/publications/fact-sheet-implementing-phishing-resistant-mfa-508c.pdf>
- Wikipedia, “Multi-factor authentication”। <https://en.wikipedia.org/wiki/Multi-factor_authentication>
