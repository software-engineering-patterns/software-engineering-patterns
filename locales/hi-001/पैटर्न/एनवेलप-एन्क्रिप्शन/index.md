---
title: एनवेलप एन्क्रिप्शन
slug: एनवेलप-एन्क्रिप्शन
category: security
kind: pattern
summary: डेटा को एक ताज़ा data key से encrypt करें, उस data key को एक master key से encrypt करें जो कभी एक key management सर्विस से बाहर नहीं जाती, और लपेटी key को ciphertext के बगल में संग्रहीत करें।
aliases:
  - लिफ़ाफ़ा एन्क्रिप्शन
  - एनवेलप एन्क्रिप्शन
  - कुंजी लपेटना
  - द्वि-स्तरीय कुंजी पदानुक्रम
  - Envelope Encryption
  - Key Wrapping
  - Two-Tier Key Hierarchy
  - DEK and KEK
tags:
  - cryptography
  - key-management
  - data-protection
  - encryption-at-rest
related:
  - सीक्रेट-मैनेजमेंट
  - टोकनाइज़ेशन
  - सॉल्टेड-पासवर्ड-हैशिंग
  - डिफ़ेंस-इन-डेप्थ
  - न्यूनतम-विशेषाधिकार-का-सिद्धांत
  - ऑडिट-ट्रेल
  - म्यूचुअल-tls
---
# एनवेलप एन्क्रिप्शन

## सारांश

Envelope encryption keys की दो परतें उपयोग करता है। डेटा का हर टुकड़ा अपनी data encryption key (DEK) से स्थानीय रूप से encrypt होता है, और वह DEK फिर एक key management service (KMS) या hardware security module में रखी एक key encryption key (KEK) द्वारा encrypt (“लपेटी”) होती है। आप लपेटी DEK को ciphertext के बगल में संग्रहीत करते हैं, एक मुहरबंद लिफ़ाफ़े में एक पत्र की तरह, और KMS को केवल छोटी keys खोलने के लिए बुलाते हैं, कभी थोक डेटा संसाधित करने के लिए नहीं।

## अन्य नाम

कुंजी लपेटना (key wrapping), द्वि-स्तरीय (या बहु-स्तरीय) कुंजी पदानुक्रम, DEK/KEK encryption। cloud providers अपने KMS दस्तावेज़ीकरण में “envelope encryption” शब्द उपयोग करते हैं; अंतर्निहित primitive को [key wrap](https://en.wikipedia.org/wiki/Key_Wrap) कहा जाता है।

## उद्देश्य

बड़े या अनेक डेटा items को कुशलता से और स्थानीय रूप से encrypt करें, जबकि root key सामग्री को एक कठोर, audited सर्विस के अंदर रखें, ताकि keys घुमाई जा सकें, पहुँच केंद्रीय रूप से नियंत्रित और log की जा सके, और एक अकेली key नष्ट करके डेटा को अपठनीय बनाया जा सके।

## समस्या

आपका स्वास्थ्य सेवा scheduling platform एक document डेटाबेस और object storage में 300 clinics के लिए clinical notes संग्रहीत करता है। एक नियामक और आपके सबसे बड़े ग्राहक ऐसी keys के साथ विश्राम में encryption माँगते हैं जिनका वे audit कर सकें और, कुछ ग्राहकों के लिए, ऐसी keys जिन्हें वे नियंत्रित और रद्द कर सकें।

स्पष्ट दृष्टिकोण सभी चोट पहुँचाते हैं। application के config में संग्रहीत एक key से सब कुछ encrypt करने का मतलब है कि जो कोई config और एक डेटाबेस backup पढ़ता है वह सब कुछ पढ़ता है, और उस key को घुमाने का मतलब terabytes को फिर से encrypt करना है। हर note को KMS की encrypt API पर भेजना key को सुरक्षित रखता है, लेकिन KMS कॉलों की आकार सीमाएँ हैं (आमतौर पर कुछ kilobytes), हर read और write में network latency जोड़ती हैं, प्रति अनुरोध पैसे लगते हैं, और rate limited हैं। सभी tenants के लिए एक अकेली key का मतलब यह भी है कि एक ग्राहक सभी को प्रभावित किए बिना अपने डेटा तक पहुँच रद्द नहीं कर सकता।

आपको मनमानी मात्रा में डेटा का स्थानीय, तेज़ encryption चाहिए, वास्तविक root keys के कभी एक कठोर सर्विस को न छोड़ते हुए, प्रति-tenant नियंत्रण, और rotation जिसका मतलब हर byte फिर से लिखना न हो।

## संदर्भ और प्रभावी कारक

- **थोक encryption स्थानीय होना चाहिए।** डेटा मात्रा और latency एक दूरस्थ सर्विस को payloads भेजने को ख़ारिज करते हैं।
- **root keys सुरक्षित होनी चाहिए।** application memory और config में keys उस किसी के लिए भी उजागर हैं जो application host या उसके backups से समझौता करता है। एक [hardware security module](https://en.wikipedia.org/wiki/Hardware_security_module) (HSM) या cloud KMS उन्हें non-exportable रखता है।
- **हर key उपयोग अधिकृत और audited होना चाहिए।** आप जानना चाहते हैं कि किस सर्विस ने किस tenant का डेटा decrypt किया, और उस क्षमता को केंद्रीय रूप से रद्द करना चाहते हैं।
- **keys को घूमना चाहिए।** policies और NIST SP 800-57 जैसे मानक cryptoperiods परिभाषित करते हैं; हर बार सारे डेटा को फिर से encrypt करना अव्यावहारिक है।
- **प्रति item एक key विस्फोट क्षेत्र सीमित करती है।** अगर एक data key लीक होती है, तो केवल एक item उजागर होता है।
- **KMS कॉलों की लागत latency और पैसा है।** प्रति item खोलना hot read paths के लिए एक अड़चन बन सकता है।

## समाधान

कम से कम दो स्तरों वाला एक key पदानुक्रम बनाएँ:

1. **Key encryption key (KEK)।** KMS या HSM के अंदर रहती है और कभी इसे नहीं छोड़ती। आप इसे पहचानकर्ता द्वारा संदर्भित करते हैं। पहुँच KMS policy द्वारा नियंत्रित है और हर उपयोग log होता है। आमतौर पर प्रति tenant, प्रति डेटा वर्गीकरण, या प्रति सर्विस एक।
2. **Data encryption key (DEK)।** प्रति object, file, या record उत्पन्न एक यादृच्छिक symmetric key (उदाहरण के लिए 256-bit AES)। यह AES-GCM जैसे एक [authenticated encryption](https://en.wikipedia.org/wiki/Authenticated_encryption) मोड से डेटा को स्थानीय रूप से encrypt करती है।

encrypt करने के लिए, KMS से एक KEK के तहत एक DEK उत्पन्न करने को कहें। KMS DEK दो बार लौटाता है: एक बार plaintext में और एक बार KEK द्वारा लपेटी। डेटा को plaintext DEK से encrypt करें, plaintext DEK को memory से मिटाएँ, और ciphertext को लपेटी DEK, KEK पहचानकर्ता, nonce, और authentication tag के साथ संग्रहीत करें।

decrypt करने के लिए, लपेटी DEK को KMS पर भेजें, जो policy जाँचता है, इसे KEK से खोलता है, कॉल log करता है, और plaintext DEK लौटाता है। डेटा को स्थानीय रूप से decrypt करें।

दोनों परतों से संदर्भ बाँधें। KMS को पास किया एक **encryption context** (उदाहरण के लिए `{tenantId, recordType}`) लपेटी DEK से cryptographically बँधा होता है, और डेटा encryption के लिए additional authenticated data (AAD) के रूप में उपयोग किया वही संदर्भ एक हमलावर को एक ciphertext को एक tenant की पंक्ति से दूसरे की पंक्ति में ले जाने से रोकता है।

प्रतिभागी हैं **KMS** (KEKs रखता है, लपेटता और खोलता है), **encryptor** (application library जो स्थानीय encryption करती है), **envelope** (ciphertext और metadata का संग्रहीत रिकॉर्ड), और **key policy** (कौन किस संदर्भ के लिए कौन सी KEK उपयोग कर सकता है)।

rotation सस्ता हो जाता है। एक KEK घुमाने का मतलब है हर छोटी DEK को नए KEK version के तहत फिर से लपेटना, या बस नए डेटा को नया version उपयोग करने देना जबकि KMS decryption के लिए पुराने versions रखता है। थोक डेटा कभी नहीं बदलता। और [crypto-shredding](https://en.wikipedia.org/wiki/Crypto-shredding) संभव हो जाती है: एक tenant की KEK का विलोपन निर्धारित करें और उनकी सभी DEKs, और इसलिए उनका सारा डेटा, backups सहित, अप्राप्य हो जाता है।

## संरचना

```mermaid
flowchart TB
    subgraph KMS["Key management service (HSM-backed)"]
        KEK["KEK: tenant-42 (non-exportable)"]
    end
    subgraph App["Application"]
        GEN["GenerateDataKey(tenant-42, context)"]
        ENC["AES-256-GCM encrypt (AAD = context)"]
    end
    subgraph Store["Database or object storage"]
        ENV["envelope: kekId, wrappedDek, iv, tag, ciphertext"]
    end
    GEN -->|request| KEK
    KEK -->|plaintext DEK + wrapped DEK| GEN
    GEN -->|plaintext DEK, then discard| ENC
    ENC --> ENV
    GEN -->|wrapped DEK| ENV
```

application tenant की KEK के तहत KMS से एक data key माँगता है। यह plaintext DEK को स्थानीय authenticated encryption के लिए एक बार उपयोग करता है और फिर इसे छोड़ देता है। संग्रहीत envelope बाद में decrypt करने के लिए आवश्यक सब कुछ ले जाता है सिवाय KEK के, जो कभी KMS को नहीं छोड़ती। decryption प्रवाह को उलटता है: लपेटी DEK और संदर्भ KMS पर भेजें, DEK वापस पाएँ, और envelope को स्थानीय रूप से खोलें।

## उदाहरण

कोड एक छोटे `KeyManagementService` interface पर निर्भर है, इसलिए वही encryptor production में एक cloud KMS के साथ और tests में एक in-memory कार्यान्वयन के साथ काम करता है। डेटा AES-256-GCM से encrypt होता है, और encryption context दोनों परतों पर बँधा है।

```typescript
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export type EncryptionContext = Readonly<Record<string, string>>;

export interface KeyManagementService {
  generateDataKey(kekId: string, context: EncryptionContext): Promise<{ plaintext: Buffer; wrapped: Buffer; kekId: string }>;
  unwrap(kekId: string, wrapped: Buffer, context: EncryptionContext): Promise<Buffer>;
  rewrap(kekId: string, wrapped: Buffer, context: EncryptionContext, newKekId: string): Promise<Buffer>;
}

export interface Envelope {
  version: 1;
  kekId: string;
  wrappedDek: string; // base64
  iv: string;         // base64, 12 bytes
  tag: string;        // base64, 16 bytes
  ciphertext: string; // base64
}

// Canonical form so the same context always yields the same AAD bytes.
const aad = (context: EncryptionContext): Buffer =>
  Buffer.from(JSON.stringify(Object.entries(context).sort(([a], [b]) => a.localeCompare(b))));

export class EnvelopeEncryptor {
  constructor(private readonly kms: KeyManagementService) {}

  async encrypt(kekId: string, plaintext: Buffer, context: EncryptionContext): Promise<Envelope> {
    const dek = await this.kms.generateDataKey(kekId, context);
    try {
      const iv = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", dek.plaintext, iv);
      cipher.setAAD(aad(context));
      const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
      return {
        version: 1,
        kekId: dek.kekId,
        wrappedDek: dek.wrapped.toString("base64"),
        iv: iv.toString("base64"),
        tag: cipher.getAuthTag().toString("base64"),
        ciphertext: ciphertext.toString("base64"),
      };
    } finally {
      dek.plaintext.fill(0); // best effort: do not keep the DEK around
    }
  }

  async decrypt(envelope: Envelope, context: EncryptionContext): Promise<Buffer> {
    const dek = await this.kms.unwrap(envelope.kekId, Buffer.from(envelope.wrappedDek, "base64"), context);
    try {
      const decipher = createDecipheriv("aes-256-gcm", dek, Buffer.from(envelope.iv, "base64"));
      decipher.setAAD(aad(context));
      decipher.setAuthTag(Buffer.from(envelope.tag, "base64"));
      // final() throws if the ciphertext, tag, or context was tampered with.
      return Buffer.concat([decipher.update(Buffer.from(envelope.ciphertext, "base64")), decipher.final()]);
    } finally {
      dek.fill(0);
    }
  }

  // KEK rotation: only the small wrapped key changes; the ciphertext is untouched.
  async rotate(envelope: Envelope, context: EncryptionContext, newKekId: string): Promise<Envelope> {
    const wrapped = await this.kms.rewrap(
      envelope.kekId, Buffer.from(envelope.wrappedDek, "base64"), context, newKekId,
    );
    return { ...envelope, kekId: newKekId, wrappedDek: wrapped.toString("base64") };
  }
}
```

tests और स्थानीय विकास के लिए, एक in-memory KMS DEKs को AES-GCM से उन KEKs के तहत लपेटता है जो वह स्वयं रखता है। production में आप इसे अपने cloud provider के KMS SDK के इर्द-गिर्द एक adapter से बदलेंगे, जिसके generate-data-key और decrypt operations उसी तरह व्यवहार करते हैं।

```typescript
export class InMemoryKms implements KeyManagementService {
  private readonly keks = new Map<string, Buffer>();

  createKey(kekId: string): void {
    this.keks.set(kekId, randomBytes(32));
  }

  async generateDataKey(kekId: string, context: EncryptionContext) {
    const plaintext = randomBytes(32);
    return { plaintext: Buffer.from(plaintext), wrapped: this.wrap(kekId, plaintext, context), kekId };
  }

  async unwrap(kekId: string, wrapped: Buffer, context: EncryptionContext): Promise<Buffer> {
    const kek = this.kek(kekId);
    const decipher = createDecipheriv("aes-256-gcm", kek, wrapped.subarray(0, 12));
    decipher.setAAD(aad(context));
    decipher.setAuthTag(wrapped.subarray(12, 28));
    return Buffer.concat([decipher.update(wrapped.subarray(28)), decipher.final()]);
  }

  async rewrap(kekId: string, wrapped: Buffer, context: EncryptionContext, newKekId: string) {
    const dek = await this.unwrap(kekId, wrapped, context);
    try {
      return this.wrap(newKekId, dek, context);
    } finally {
      dek.fill(0);
    }
  }

  private wrap(kekId: string, dek: Buffer, context: EncryptionContext): Buffer {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.kek(kekId), iv);
    cipher.setAAD(aad(context));
    const body = Buffer.concat([cipher.update(dek), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), body]);
  }

  private kek(kekId: string): Buffer {
    const key = this.keks.get(kekId);
    if (!key) throw new Error(`unknown or deleted KEK ${kekId}`);
    return key;
  }
}

// Usage: per-tenant KEKs for clinical notes.
const kms = new InMemoryKms();
kms.createKey("tenant-42/v1");
const encryptor = new EnvelopeEncryptor(kms);

const context = { tenantId: "42", recordType: "clinical-note" };
const envelope = await encryptor.encrypt("tenant-42/v1", Buffer.from("Patient reports improvement."), context);
// Persist JSON.stringify(envelope) in the notes table or as object metadata.

const note = await encryptor.decrypt(envelope, context);
console.log(note.toString("utf8"));

kms.createKey("tenant-42/v2");
const rotated = await encryptor.rotate(envelope, context, "tenant-42/v2");
```

संदर्भ keys जितना ही मायने रखता है। अगर कोई tenant 42 के envelope को tenant 7 की पंक्ति में कॉपी करता है, तो tenant 7 के संदर्भ से decrypt करना KMS पर विफल होता है (लपेटी key के लिए ग़लत संदर्भ) और फिर GCM पर (ग़लत AAD), चुपचाप एक दूसरे clinic के notes लौटाने के बजाय। हर encryption के लिए ताज़ा 12-byte यादृच्छिक IV यहाँ सुरक्षित है क्योंकि हर DEK ठीक एक संदेश encrypt करती है; अगर आप कई संदेशों के लिए एक DEK फिर से उपयोग करते हैं, तो [Galois/Counter Mode](https://en.wikipedia.org/wiki/Galois/Counter_Mode) सीमाओं के भीतर अच्छी तरह रहने के लिए गिनती ट्रैक करें।

## कब उपयोग करें

- application डेटा (records, files, backups, संदेश payloads) को एक KMS या HSM द्वारा संरक्षित keys से विश्राम में encrypt करना।
- multi-tenant सिस्टम जहाँ हर ग्राहक को एक अलग key, स्वतंत्र निरस्तीकरण, या ग्राहक-प्रबंधित keys चाहिए।
- बड़े objects जो KMS अनुरोध आकार सीमाओं से अधिक हैं, या उच्च-मात्रा पथ जहाँ प्रति item दूरस्थ encryption बहुत धीमा या महँगा होगा।
- जब आपको सारे संग्रहीत डेटा को फिर से encrypt किए बिना key rotation चाहिए।
- जब आपको crypto-shredding चाहिए: एक key नष्ट करके डेटा को हर जगह, backups सहित, अप्राप्य बनाना।

## कब उपयोग न करें

- उपयोगकर्ता passwords संग्रहीत करने के लिए। passwords सत्यापित होने चाहिए, कभी decrypt नहीं; [सॉल्टेड पासवर्ड हैशिंग](../सॉल्टेड-पासवर्ड-हैशिंग/) उपयोग करें।
- जब platform पहले से पारदर्शी विश्राम-में encryption देता है जो आपकी आवश्यकताओं को पूरा करता है (प्रबंधित disk या डेटाबेस encryption, जो आमतौर पर आंतरिक रूप से envelope encryption उपयोग करता है)। एक ख़तरे के बिना जिसका यह समाधान करे एक application परत न जोड़ें।
- एक API key या एक password जैसे छोटे secrets के लिए जिन्हें आपकी सर्विस को पढ़ना है। उन्हें [सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/) में संग्रहीत करें और इसे encryption संभालने दें।
- जब आपको संवेदनशील मानों को downstream सिस्टमों में उन्हें उजागर किए बिना उपयोग करना है, जैसे analytics में card numbers। [टोकनाइज़ेशन](../टोकनाइज़ेशन/) मान को encrypt करने के बजाय एक अर्थहीन token से बदलता है।
- जब आप key policy, auditing, और KMS keys के backups संचालित नहीं कर सकते। एक हटाई या अप्राप्य KEK का मतलब स्थायी डेटा हानि है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| थोक डेटा आकार की परवाह किए बिना पूरी गति पर स्थानीय रूप से encrypt होता है | अधिक गतिशील भाग: key पदानुक्रम, envelope स्वरूप, KMS integration |
| root keys कभी KMS या HSM को नहीं छोड़तीं | हर decrypt को एक KMS कॉल चाहिए जब तक आप DEKs cache न करें, जो अलगाव कमज़ोर करता है |
| हर key उपयोग के लिए केंद्रीय policy और audit | KMS उपलब्धता reads के लिए एक निर्भरता बन जाती है |
| छोटी keys को फिर से लपेटकर सस्ता KEK rotation | एक KEK खोना या हटाना डेटा को अपरिवर्तनीय रूप से नष्ट करता है |
| प्रति-tenant KEKs अलग निरस्तीकरण और crypto-shredding सक्षम करती हैं | encrypted fields को डेटाबेस द्वारा index, search, या sort नहीं किया जा सकता |

केंद्रीय तनाव अलगाव और लागत के बीच है। सबसे शुद्ध डिज़ाइन प्रति item एक ताज़ा DEK और हर decrypt के लिए एक KMS कॉल उपयोग करता है, जो सबसे ऊँची latency और क़ीमत पर सबसे सूक्ष्म audit और सबसे छोटा विस्फोट क्षेत्र देता है। खोली DEKs को थोड़े समय के लिए cache करना, या items के एक batch के लिए एक DEK फिर से उपयोग करना, reads को सस्ता बनाता है लेकिन उसे चौड़ा करता है जो एक memory समझौता उजागर करता है और KMS log को कम सटीक बनाता है। cache जीवनकाल और पुन: उपयोग सीमाएँ जान-बूझकर चुनें, उन्हें लिखें, और उन्हें प्रति डेटा वर्गीकरण configurable बनाएँ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **जहाँ संभव हो एक परखी library उपयोग करें।** AWS Encryption SDK और Google Tink envelope encryption, key commitment, और data-key caching को सही ढंग से लागू करते हैं। केवल पतली adapter परत के लिए अपना लिखें।
- **envelope स्वरूप को version करें।** एक version field, KEK पहचानकर्ता, और algorithm विवरण शामिल करें, ताकि आप बाद में यह अनुमान लगाए बिना algorithms बदल सकें कि पुराने records कैसे लिखे गए थे।
- **संदर्भ बाँधें, और इसे मानक बनाएँ।** स्थिर, गैर-secret पहचानकर्ता (tenant, table, record प्रकार, record ID) उपयोग करें और उन्हें नियतात्मक रूप से serialize करें, जैसा `aad` helper करता है।
- **plaintext DEKs कभी संग्रहीत न करें।** logs, disk पर caches, या त्रुटि संदेशों में नहीं। उपयोग के बाद buffers शून्य करें, यह स्वीकार करते हुए कि garbage-collected runtimes इसे सर्वोत्तम प्रयास बनाते हैं।
- **KEK विलोपन से सुरक्षा करें।** KMS में विलोपन खिड़कियाँ या soft-delete सक्षम करें, प्रतिबंधित करें कि कौन key विलोपन निर्धारित कर सकता है, और उस पर alert करें।
- **KEKs को एक समय-सारणी पर घुमाएँ।** अधिकांश KMS उत्पाद decryption के लिए पुराने versions रखते हुए एक नया key version जोड़कर स्वचालित रूप से घुमा सकते हैं। अगर policy माँगे तो पुरानी DEKs को पृष्ठभूमि में फिर से लपेटें।
- **KMS अनुमतियाँ प्रतिबंधित करें।** हर सर्विस को केवल उन KEKs और संदर्भों पर decrypt अधिकार दें जिनकी उसे ज़रूरत है, [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/) का अनुसरण करते हुए, और KMS logs को अपने [ऑडिट ट्रेल](../ऑडिट-ट्रेल/) पर भेजें।
- **छेड़छाड़ परखें।** unit tests को दिखाना चाहिए कि ciphertext, tag, लपेटी key, या संदर्भ में एक बदला byte decryption को विफल करता है।

## ज्ञात उपयोग

- एडब्ल्यूएस KMS envelope encryption के लिए `GenerateDataKey` और `Decrypt` उजागर करता है, और Amazon S3 और Amazon EBS जैसी सर्विसें इसे server-side encryption के लिए उपयोग करती हैं।
- गूगल Cloud KMS envelope encryption को अपने अनुशंसित दृष्टिकोण के रूप में प्रलेखित करता है, और Google Cloud सर्विसें इसे customer-managed encryption keys के लिए उपयोग करती हैं।
- एज़्योर Storage का client-पक्ष encryption हर blob की सामग्री encryption कुंजी को Azure Key Vault की एक कुंजी encryption कुंजी से लपेटता है।
- हैशीकॉर्प Vault का transit secrets engine envelope encryption के लिए data keys उत्पन्न कर सकता है।
- कुबेरनेटीज़ एक KMS provider plugin उपयोग करके etcd में Secrets को विश्राम में encrypt कर सकता है जो उसी DEK और KEK मॉडल का अनुसरण करता है।

## संबंधित पैटर्न

- [सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/): छोटे secrets संग्रहीत करता है और अक्सर उन्हें आंतरिक रूप से envelope encryption से सुरक्षित करता है।
- [टोकनाइज़ेशन](../टोकनाइज़ेशन/): संवेदनशील मानों को जगह पर encrypt करने के बजाय सरोगेट्स से बदलता है।
- [सॉल्टेड पासवर्ड हैशिंग](../सॉल्टेड-पासवर्ड-हैशिंग/): उन मानों के लिए एकतरफ़ा विकल्प जिन्हें आपको केवल सत्यापित करना है।
- [डिफ़ेंस इन डेप्थ](../डिफ़ेंस-इन-डेप्थ/): application-स्तरीय envelope encryption disk और डेटाबेस encryption के नीचे एक परत जोड़ता है।
- [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/): सीमित करता है कि कौन सी सर्विसें किन tenants की keys खोल सकती हैं।
- [ऑडिट ट्रेल](../ऑडिट-ट्रेल/): KMS logs हर खोलना दिखाते हैं, किसके द्वारा, और किस संदर्भ के लिए।
- [म्यूचुअल TLS](../म्यूचुअल-tls/): पारगमन में उस डेटा की सुरक्षा करता है जिसे envelope encryption विश्राम में सुरक्षित करता है।

## संदर्भ और आगे पढ़ने के लिए

- Amazon Web Services, “AWS KMS cryptography essentials” (envelope encryption), AWS Key Management Service Developer Guide। <https://docs.aws.amazon.com/kms/latest/developerguide/kms-cryptography.html>
- Amazon Web Services, “Encryption context”, AWS Key Management Service Developer Guide। <https://docs.aws.amazon.com/kms/latest/developerguide/encrypt_context.html>
- Google Cloud, “Envelope encryption”, Cloud KMS दस्तावेज़ीकरण। <https://cloud.google.com/kms/docs/envelope-encryption>
- Microsoft, “Client-side encryption for blobs”, Microsoft Learn। <https://learn.microsoft.com/en-us/azure/storage/common/storage-client-side-encryption>
- Elaine Barker, *Recommendation for Key Management: Part 1, General*, NIST SP 800-57 Part 1 Revision 5, 2020। <https://doi.org/10.6028/NIST.SP.800-57pt1r5>
- Morris Dworkin, *Recommendation for Block Cipher Modes of Operation: Galois/Counter Mode (GCM) and GMAC*, NIST SP 800-38D, 2007। <https://doi.org/10.6028/NIST.SP.800-38D>
- J. Schaad और R. Housley, “Advanced Encryption Standard (AES) Key Wrap Algorithm”, RFC 3394, IETF, 2002। <https://www.rfc-editor.org/rfc/rfc3394>
- OWASP Cheat Sheet Series, “Cryptographic Storage Cheat Sheet”। <https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html>
- Amazon Web Services, “What is the AWS Encryption SDK?”। <https://docs.aws.amazon.com/encryption-sdk/latest/developer-guide/introduction.html>
- Google, Tink cryptographic library दस्तावेज़ीकरण। <https://developers.google.com/tink>
