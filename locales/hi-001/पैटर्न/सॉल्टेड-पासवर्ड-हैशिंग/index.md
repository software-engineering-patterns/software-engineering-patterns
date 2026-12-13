---
title: सॉल्टेड पासवर्ड हैशिंग
slug: सॉल्टेड-पासवर्ड-हैशिंग
category: security
kind: pattern
summary: passwords को password और एक अद्वितीय यादृच्छिक salt पर गणना किए एक धीमे, memory-hard hash फ़ंक्शन के output के रूप में संग्रहीत करें, कभी plaintext या उलटने योग्य ciphertext के रूप में नहीं।
aliases:
  - सॉल्टेड पासवर्ड हैशिंग
  - नमकीन पासवर्ड हैशिंग
  - पासवर्ड हैशिंग
  - अनुकूली पासवर्ड हैशिंग
  - पासवर्ड भंडारण
  - Salted Password Hashing
  - Password Hashing
  - Adaptive Password Hashing
  - Password Storage
tags:
  - authentication
  - cryptography
  - credentials
related:
  - मल्टी-फ़ैक्टर-ऑथेंटिकेशन
  - api-की
  - सीक्रेट-मैनेजमेंट
  - एनवेलप-एन्क्रिप्शन
  - डिफ़ेंस-इन-डेप्थ
  - रेट-लिमिटिंग
  - डिफ़ॉल्ट-रूप-से-सुरक्षित
---
# सॉल्टेड पासवर्ड हैशिंग

## सारांश

एक उपयोगकर्ता का password कभी संग्रहीत न करें। उससे एक जान-बूझकर धीमे, salted एकतरफ़ा फ़ंक्शन (Argon2id, scrypt, bcrypt, या PBKDF2) द्वारा निकाला गया एक मान संग्रहीत करें, salt और लागत parameters के साथ। login पर, जमा किए password पर फ़ंक्शन की फिर से गणना करें और तुलना करें। अगर डेटाबेस लीक होता है, तो हमलावरों को सीधे कोई passwords नहीं मिलते और उन्हें हर account के लिए अलग से हर अनुमान पर वास्तविक गणना समय ख़र्च करना पड़ता है।

## अन्य नाम

पासवर्ड हैशिंग (password hashing), अनुकूली पासवर्ड हैशिंग (adaptive password hashing), पासवर्ड भंडारण (password storage)। शामिल फ़ंक्शनों को अक्सर password hashing फ़ंक्शन या password-आधारित [key derivation functions](https://en.wikipedia.org/wiki/Key_derivation_function) (KDFs) कहा जाता है।

## उद्देश्य

एक चुराए credential डेटाबेस को जितना हो सके बेकार बनाएँ: पढ़ने के लिए कोई plaintext नहीं, कोई साझा काम नहीं जिसे एक हमलावर उपयोगकर्ताओं के पार फिर से उपयोग कर सके, और एक प्रति-अनुमान लागत इतनी ऊँची कि केवल कमज़ोर passwords गिरें, और केवल धीरे-धीरे।

## समस्या

आपके bookings platform पर 4 million ग्राहक accounts हैं। `users` table का एक backup ग़लती से एक सार्वजनिक storage bucket में उजागर हो जाता है। आगे क्या होता है यह पूरी तरह एक column पर निर्भर है।

अगर इसमें plaintext है, तो हर account तुरंत समझौता हो जाता है, साथ ही हर दूसरी site जहाँ उन ग्राहकों ने password फिर से उपयोग किया। अगर इसमें उसी config repository में बैठी एक key से encrypted passwords हैं, तो एक और कदम के बाद परिणाम वही है। अगर इसमें unsalted SHA-256 hashes हैं, तो हमलावर उन्हें पहले से गणना की [rainbow tables](https://en.wikipedia.org/wiki/Rainbow_table) में खोजते हैं और आम वालों को मिनटों में तोड़ देते हैं; इससे भी बुरा, `Summer2024!` वाले हर उपयोगकर्ता का hash एक ही है, इसलिए एक को तोड़ना हज़ारों को तोड़ता है। एक salt के साथ भी, SHA-256 तेज़ होने के लिए डिज़ाइन किया गया है, और एक अकेला आधुनिक GPU प्रति सेकंड अरबों SHA-256 hashes गणना करता है, इसलिए एक [brute-force](https://en.wikipedia.org/wiki/Brute-force_attack) शब्दकोश रन रात भर में मानव-चुने passwords के एक बड़े हिस्से से गुज़र जाता है।

समस्या यह है कि passwords लोगों द्वारा चुने गए कम-entropy secrets हैं। बचाव secret के अनुमान लगाने में कठिन होने पर निर्भर नहीं हो सकता; इसे हर अनुमान को महँगा बनाना होगा और सुनिश्चित करना होगा कि कोई अनुमान एक से अधिक account में मदद न करे।

## संदर्भ और प्रभावी कारक

- **breaches होते हैं।** SQL injection, लीक backups, अंदरूनी पहुँच, और ग़लत configured replicas सभी tables उजागर करते हैं। योजना बनाएँ कि hash column किसी दिन सार्वजनिक होगा।
- **मानव passwords अनुमान योग्य हैं।** शब्दकोश, लीक-password सूचियाँ, और विकृति नियम ज़्यादातर वह कवर करते हैं जो लोग चुनते हैं।
- **हमलावरों के पास समानांतर hardware है।** GPUs और कस्टम chips सस्ते, तेज़ hash फ़ंक्शनों पर बड़े पैमाने पर हमला करना तुच्छ बनाते हैं।
- **login पर्याप्त तेज़ रहना चाहिए।** हर login hash एक बार चलाता है। एक सेकंड का चौथाई स्वीकार्य है; दस सेकंड नहीं, और एक अप्रमाणित endpoint पर महँगी hashing एक denial-of-service सतह है।
- **hardware हर साल तेज़ होता है।** एक लागत जो 2015 में पर्याप्त थी आज कमज़ोर है, इसलिए parameters को password resets के लिए बाध्य किए बिना समायोज्य होना चाहिए।
- **encryption उलटने योग्य है।** जो कुछ भी decrypt किया जा सकता है उसे वह कोई भी decrypt कर सकता है जो डेटा के साथ key चुराता है।

## समाधान

हर password को एक समर्पित password hashing फ़ंक्शन से hash करें, प्रति password एक ताज़ा यादृच्छिक salt उपयोग करते हुए, और परिणाम को एक स्व-वर्णनात्मक स्वरूप में संग्रहीत करें।

- **Salt।** एक [salt](https://en.wikipedia.org/wiki/Salt_(cryptography)) एक यादृच्छिक मान (16 bytes पर्याप्त है) है जो प्रति password उत्पन्न और hash के बगल में संग्रहीत होता है। यह गुप्त नहीं है। इसका काम समान passwords को अलग hashes उत्पन्न करवाना और पहले से गणना की tables को बेकार बनाना है, ताकि हमलावरों को हर account पर अलग से हमला करना पड़े।
- **धीमा, memory-hard फ़ंक्शन।** जहाँ उपलब्ध हो Argon2id (RFC 9106) उपयोग करें, एक मज़बूत विकल्प के रूप में scrypt (RFC 7914), पुरानी संगतता के लिए bcrypt, या जहाँ केवल FIPS-सत्यापित primitives की अनुमति हो वहाँ एक ऊँची iteration गिनती के साथ PBKDF2 (RFC 8018)। ये फ़ंक्शन एक समायोज्य कार्य कारक लेते हैं, और Argon2id और scrypt को memory की एक configurable मात्रा भी चाहिए, जो GPU और ASIC हमलों को कुंद करती है।
- **स्व-वर्णनात्मक भंडारण।** algorithm, parameters, salt, और hash को एक string में साथ संग्रहीत करें, उदाहरण के लिए PHC string स्वरूप में (`$argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>`)। यह आपको बाद में parameters बढ़ाने और फिर भी पुराने hashes सत्यापित करने देता है।
- **login पर फिर से hash करें।** जब एक उपयोगकर्ता पुराने parameters वाले hash के साथ सफलतापूर्वक login करता है, तो आपके पास एक क्षण के लिए memory में plaintext है; वर्तमान parameters के साथ एक नया hash गणना और संग्रहीत करें।
- **वैकल्पिक pepper।** एक [pepper](https://en.wikipedia.org/wiki/Pepper_(cryptography)) एक गुप्त key है, डेटाबेस के बाहर रखी (एक secrets manager या एक hardware security module में), hashing से पहले या बाद में HMAC के साथ लागू। तब केवल-डेटाबेस लीक कुछ भी तोड़ने योग्य नहीं देता।

प्रतिभागी हैं **password hasher** (फ़ंक्शन और इसके parameters), **credential store** (encoded hash के साथ प्रति उपयोगकर्ता एक पंक्ति), **सत्यापक** (login कोड जो फिर से गणना करता है और स्थिर समय में तुलना करता है), और **policy** (वर्तमान लक्ष्य parameters और rehash नियम)।

## संरचना

```mermaid
flowchart LR
    subgraph Registration
        P1[password] --> H1[scrypt or Argon2id]
        S1[random 16-byte salt] --> H1
        H1 --> E1["$scrypt$ln=17,r=8,p=1$salt$hash"]
        E1 --> DB[(users.password_hash)]
    end
    subgraph Login
        P2[submitted password] --> H2[same function, stored salt and params]
        DB --> H2
        H2 --> C{constant-time equal?}
        C -->|yes, params outdated| R[rehash with current params]
        C -->|yes| OK[authenticated]
        C -->|no| NO[reject]
    end
```

पंजीकरण पर, एक नया salt और वर्तमान parameters एक hash उत्पन्न करते हैं, और encoded string डेटाबेस में जाती है। login पर, सत्यापक संग्रहीत string को parse करता है, जमा किए password पर संग्रहीत salt और parameters के साथ वही फ़ंक्शन फिर से चलाता है, और outputs की स्थिर समय में तुलना करता है। अगर मिलान सफल होता है और संग्रहीत parameters वर्तमान policy से नीचे हैं, तो यह मौक़े पर hash को उन्नत करता है।

## उदाहरण

Node.js `node:crypto` में scrypt देता है, इसलिए इस उदाहरण को कोई निर्भरता नहीं चाहिए। यह OWASP Password Storage Cheat Sheet के scrypt मार्गदर्शन (N = 2^17, r = 8, p = 1) का अनुसरण करता है, जिसे प्रति hash लगभग 128 MiB memory चाहिए, इसलिए यह `maxmem` को डिफ़ॉल्ट से ऊपर उठाता है।

```typescript
import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

interface ScryptParams { logN: number; r: number; p: number }

const CURRENT: ScryptParams = { logN: 17, r: 8, p: 1 };
const KEY_LENGTH = 32;
const SALT_LENGTH = 16;

function derive(password: string, salt: Buffer, params: ScryptParams): Promise<Buffer> {
  const options: ScryptOptions = {
    N: 2 ** params.logN,
    r: params.r,
    p: params.p,
    maxmem: 256 * 1024 * 1024, // must exceed 128 * N * r bytes
  };
  return new Promise((resolve, reject) => {
    scrypt(password.normalize("NFKC"), salt, KEY_LENGTH, options, (err, key) =>
      err ? reject(err) : resolve(key),
    );
  });
}

function encode(params: ScryptParams, salt: Buffer, hash: Buffer): string {
  return `$scrypt$ln=${params.logN},r=${params.r},p=${params.p}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

function decode(stored: string): { params: ScryptParams; salt: Buffer; hash: Buffer } | null {
  const m = /^\$scrypt\$ln=(\d+),r=(\d+),p=(\d+)\$([A-Za-z0-9+/=]+)\$([A-Za-z0-9+/=]+)$/.exec(stored);
  if (!m) return null;
  return {
    params: { logN: Number(m[1]), r: Number(m[2]), p: Number(m[3]) },
    salt: Buffer.from(m[4], "base64"),
    hash: Buffer.from(m[5], "base64"),
  };
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  return encode(CURRENT, salt, await derive(password, salt, CURRENT));
}

export async function verifyPassword(
  password: string,
  stored: string,
): Promise<{ valid: boolean; upgradedHash?: string }> {
  const parsed = decode(stored);
  if (!parsed) return { valid: false };
  const candidate = await derive(password, parsed.salt, parsed.params);
  const valid = candidate.length === parsed.hash.length && timingSafeEqual(candidate, parsed.hash);
  if (!valid) return { valid: false };

  const outdated =
    parsed.params.logN < CURRENT.logN || parsed.params.r !== CURRENT.r || parsed.params.p !== CURRENT.p;
  return outdated ? { valid: true, upgradedHash: await hashPassword(password) } : { valid: true };
}
```

login सर्विस इसे इस तरह उपयोग करती है। अज्ञात email पर नक़ली सत्यापन पर ध्यान दें, ताकि प्रतिक्रिया समय यह प्रकट न करे कि किन emails के accounts हैं, और लंबाई सीमा, जो उस काम को सीमित करती है जिसे एक हमलावर प्रति अनुरोध बाध्य कर सकता है।

```typescript
interface UserRow { id: string; email: string; passwordHash: string }

declare const db: {
  findUserByEmail(email: string): Promise<UserRow | undefined>;
  updatePasswordHash(userId: string, hash: string): Promise<void>;
};

const MAX_PASSWORD_LENGTH = 256;
const DUMMY_HASH = await hashPassword(randomBytes(16).toString("hex"));

export async function register(email: string, password: string): Promise<string> {
  if (password.length < 12 || password.length > MAX_PASSWORD_LENGTH) {
    throw new Error("Password must be 12 to 256 characters");
  }
  return hashPassword(password); // persist this string, never the password
}

export async function login(email: string, password: string): Promise<string | null> {
  if (password.length > MAX_PASSWORD_LENGTH) return null;
  const user = await db.findUserByEmail(email.trim().toLowerCase());
  const result = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !result.valid) return null;

  if (result.upgradedHash) await db.updatePasswordHash(user.id, result.upgradedHash);
  return user.id;
}
```

यहाँ तीन विकल्प जान-बूझकर हैं। password को hashing से पहले Unicode-सामान्यीकृत किया जाता है ताकि अलग keyboards पर टाइप किया वही password एक जैसा hash हो। तुलना एक लंबाई जाँच के बाद `timingSafeEqual` उपयोग करती है, क्योंकि वह फ़ंक्शन असमान लंबाइयों पर throw करता है। और `verifyPassword` इसे लिखने के बजाय एक उन्नत hash लौटाता है, hashing module को डेटाबेस चिंताओं से मुक्त और परखने में आसान रखते हुए।

## कब उपयोग करें

- किसी भी समय जब आपका सिस्टम एक secret संग्रहीत करता है जिसे एक मनुष्य ने चुना या याद किया: account passwords, passwords के रूप में उपयोग किए PINs, passphrases।
- [मल्टी-फ़ैक्टर ऑथेंटिकेशन](../मल्टी-फ़ैक्टर-ऑथेंटिकेशन/) के लिए पुनर्प्राप्ति codes और backup codes, जो इतने छोटे हैं कि उन्हें उसी तरह सुरक्षित करना सार्थक है।
- एक पुरानी योजना (unsalted MD5 या SHA-1, या उलटने योग्य encryption) से दूर migrate करते समय, लक्ष्य स्वरूप के रूप में।
- जब आपको एक passphrase से एक encryption key निकालनी है, उन्हीं फ़ंक्शनों को एक KDF के रूप में उपयोग करते हुए।

## कब उपयोग न करें

- [API की](../api-की/) या session tokens जैसे उच्च-entropy यादृच्छिक credentials के लिए। एक अकेला SHA-256 पर्याप्त है क्योंकि उनका अनुमान नहीं लगाया जा सकता, और एक धीमा hash केवल हर अनुरोध में latency जोड़ेगा।
- जब आपको मूल मान वापस चाहिए, उदाहरण के लिए एक डेटाबेस password जिसे आपकी सर्विस को एक server को प्रस्तुत करना है। वह [सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/) या [एनवेलप एन्क्रिप्शन](../एनवेलप-एन्क्रिप्शन/) का काम है, hashing का नहीं।
- जब आप single sign-on के ज़रिए login एक identity provider को सौंपकर, या passkeys उपयोग करके, passwords संग्रहीत करने से पूरी तरह बच सकते हैं। सबसे सुरक्षित password डेटाबेस वह है जो आपके पास नहीं है।
- सामान्य डेटा अखंडता या checksums के लिए, जहाँ SHA-256 जैसे तेज़ hashes सही उपकरण हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एक लीक table सीधे कोई passwords प्रकट नहीं करती | हर login की लागत दसियों से सैकड़ों मिलीसेकंड CPU और वास्तविक memory है |
| salts प्रति-account हमलों को बाध्य करते हैं और rainbow tables को विफल करते हैं | एक सार्वजनिक endpoint पर महँगी hashing का denial of service के लिए दुरुपयोग किया जा सकता है |
| समायोज्य लागत login पर rehash के ज़रिए hardware के साथ क़दम मिलाती है | कमज़ोर passwords फिर भी लक्षित अनुमान से गिरते हैं, बस धीरे |
| स्व-वर्णनात्मक स्वरूप क्रमिक algorithm migration की अनुमति देता है | जो उपयोगकर्ता कभी login नहीं करते वे बाध्य reset तक पुराने, कमज़ोर hashes रखते हैं |
| अच्छी तरह समझा गया, हर भाषा में परिपक्व library समर्थन के साथ | parameter चुनाव को आपके production hardware पर benchmarking चाहिए |

केंद्रीय तनाव उस लागत के बीच है जो आप हमलावरों पर थोपते हैं और जो आप हर वैध login पर चुकाते हैं। आप CPU समय और memory में सुरक्षा ख़रीदते हैं, और आप इसे उन servers पर ख़रीदते हैं जिन्हें भार के तहत भी प्रतिक्रियाशील रहना है। सामान्य समाधान है अपने hardware को benchmark करना, सबसे ऊँचे parameters चुनना जो एक अकेले सत्यापन को लगभग एक सेकंड के चौथाई से नीचे रखें, login endpoint को [रेट लिमिटिंग](../रेट-लिमिटिंग/) से सुरक्षित करना, और हर एक या दो साल में संख्याओं पर फिर से विचार करना।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक library या platform उपयोग करें।** कुछ बार दोहराए `sha256(salt + password)` जैसी कोई संरचना न गढ़ें। एक अनुरक्षित कार्यान्वयन से Argon2id, scrypt, bcrypt, या PBKDF2 उपयोग करें।
- **bcrypt की सीमाएँ जानें।** bcrypt इनपुट के केवल पहले 72 bytes उपयोग करता है। या तो passwords को 72 bytes पर सीमित करें या सावधानी से prehash करें (एक pepper के साथ HMAC, base64 के रूप में encoded), क्योंकि कच्चे binary prehashes में null bytes हो सकते हैं जिन्हें कुछ कार्यान्वयन काट देते हैं।
- **पुराने hashes को बिना प्रतीक्षा किए उन्नत करें।** पुराने hashes को लपेटें: हर उपयोगकर्ता के लिए अभी `scrypt(md5_hash)` संग्रहीत करें, पंक्ति को लपेटा हुआ चिह्नित करें, और अगले login पर इसे एक प्रत्यक्ष hash से बदलें। यह जोखिम को तुरंत बंद करता है।
- **peppers को डेटाबेस से बाहर रखें।** अगर आप एक उपयोग करते हैं, तो इसे एक secrets manager या hardware security module में रखें और योजना बनाएँ कि इसे कैसे घुमाना है, क्योंकि rotation को या तो एक reset या एक versioned pepper चाहिए।
- **event loop से हटकर hash करें।** Node.js में async `scrypt` libuv thread pool पर चलता है; समवर्ती logins के लिए pool (`UV_THREADPOOL_SIZE`) का आकार तय करें।
- **passwords कभी log न करें।** उन्हें अनुरोध logs, त्रुटि रिपोर्टों, और analytics से हटाएँ, विफल प्रयासों सहित, जिनमें अक्सर username field में टाइप किया एक password होता है।
- **breached passwords के विरुद्ध जाँचें।** NIST SP 800-63B पंजीकरण और बदलाव पर ज्ञात breach संग्रहों में पाए passwords को अस्वीकार करने की सिफ़ारिश करता है।
- **कम parameters के साथ परखें।** parameters इंजेक्ट करें ताकि unit tests एक छोटी लागत के साथ चलें जबकि एक integration test production मानों को स्थिर करता है।

## ज्ञात उपयोग

- यूनिक्स सिस्टमों ने 1970 के दशक के अंत से salted password hashes संग्रहीत किए हैं; आधुनिक Linux वितरण `/etc/shadow` में yescrypt या SHA-512-आधारित crypt उपयोग करते हैं।
- जैंगो डिफ़ॉल्ट रूप से SHA-256 के साथ PBKDF2 उपयोग करता है और Argon2 और bcrypt का समर्थन करता है, settings बदलने पर login पर hashes उन्नत करते हुए।
- स्प्रिंग Security का `DelegatingPasswordEncoder` एक algorithm पहचानकर्ता prefix संग्रहीत करता है ताकि applications encoders के बीच migrate कर सकें।
- आर्गन2 ने 2015 में Password Hashing Competition जीती और अब RFC 9106 में मानकीकृत है।
- बीक्रिप्ट, 1999 में OpenBSD द्वारा प्रस्तुत, कई frameworks में डिफ़ॉल्ट बना हुआ है, Ruby on Rails के `has_secure_password` सहित।

## संबंधित पैटर्न

- [मल्टी-फ़ैक्टर ऑथेंटिकेशन](../मल्टी-फ़ैक्टर-ऑथेंटिकेशन/): एक कारक जोड़ता है जो एक चुराया या तोड़ा password नहीं दे सकता।
- [API की](../api-की/): उच्च-entropy मशीन credentials, एक धीमे के बजाय एक तेज़ hash के साथ संग्रहीत।
- [सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/): एक pepper के लिए सही घर, और उन secrets के लिए जिन्हें आपकी सर्विस को वापस पढ़ना है।
- [एनवेलप एन्क्रिप्शन](../एनवेलप-एन्क्रिप्शन/): उलटने योग्य समकक्ष, उस डेटा के लिए जिसे आपको बाद में decrypt करना है; passwords को कभी hash के बजाय encrypt नहीं किया जाना चाहिए।
- [रेट लिमिटिंग](../रेट-लिमिटिंग/): online अनुमान और उस CPU को सीमित करता है जिसे एक हमलावर आपको ख़र्च करने के लिए बाध्य कर सकता है।
- [डिफ़ेंस इन डेप्थ](../डिफ़ेंस-इन-डेप्थ/): hashing एक breach की क्षति सीमित करती है; यह breach को नहीं रोकती।
- [डिफ़ॉल्ट रूप से सुरक्षित](../डिफ़ॉल्ट-रूप-से-सुरक्षित/): frameworks जो बिना कुछ किए passwords को सही ढंग से hash करते हैं हर टीम को इसे अकेले सही करने से बचाते हैं।

## संदर्भ और आगे पढ़ने के लिए

- OWASP Cheat Sheet Series, “Password Storage Cheat Sheet”। <https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html>
- National Institute of Standards and Technology, *Digital Identity Guidelines: Authentication and Authenticator Management*, NIST SP 800-63B-4, 2025। <https://doi.org/10.6028/NIST.SP.800-63B-4>
- Robert Morris और Ken Thompson, “Password Security: A Case History”, *Communications of the ACM* 22(11), 1979।
- Niels Provos और David Mazières, “A Future-Adaptable Password Scheme”, USENIX Annual Technical Conference, 1999। <https://www.usenix.org/legacy/events/usenix99/provos/provos.pdf>
- A. Biryukov, D. Dinu, D. Khovratovich, और S. Josefsson, “Argon2 Memory-Hard Function for Password Hashing and Proof-of-Work Applications”, RFC 9106, IETF, 2021। <https://www.rfc-editor.org/rfc/rfc9106>
- C. Percival और S. Josefsson, “The scrypt Password-Based Key Derivation Function”, RFC 7914, IETF, 2016। <https://www.rfc-editor.org/rfc/rfc7914>
- K. Moriarty, B. Kaliski, और A. Rusch, “PKCS #5: Password-Based Cryptography Specification Version 2.1”, RFC 8018, IETF, 2017। <https://www.rfc-editor.org/rfc/rfc8018>
- Password Hashing Competition। <https://www.password-hashing.net/>
- Node.js दस्तावेज़ीकरण, “Crypto”। <https://nodejs.org/api/crypto.html>
- Wikipedia, “Salt (cryptography)”। <https://en.wikipedia.org/wiki/Salt_(cryptography)>
