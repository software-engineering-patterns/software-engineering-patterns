---
title: वैले की
slug: वैले-की
category: cloud
kind: pattern
summary: एक client को एक अल्पकालिक, संकीर्ण दायरे वाला token या हस्ताक्षरित URL दें ताकि वह एक storage सर्विस में एक विशिष्ट संसाधन को सीधे पढ़ या लिख सके, आपके application के डेटा आगे बढ़ाए बिना।
aliases:
  - वैले की
  - सेवक कुंजी
  - पूर्व-हस्ताक्षरित यूआरएल
  - Valet Key
  - Presigned URL
  - Signed URL
  - Shared Access Signature
tags:
  - cloud
  - security
  - storage
  - performance
  - authorization
related:
  - स्टैटिक-कंटेंट-होस्टिंग
  - एक्सेस-टोकन
  - गेटकीपर
  - फ़ेडरेटेड-आइडेंटिटी
  - सीक्रेट-मैनेजमेंट
  - एसिंक्रोनस-रिक्वेस्ट-रिप्लाई
  - गेटवे-ऑफ़लोडिंग
---
# वैले की

## सारांश

एक वैले की एक token है जो एक client को एक विशिष्ट संसाधन तक, विशिष्ट अनुमतियों के साथ, थोड़े समय के लिए, सीधे उस storage या messaging सर्विस पर पहुँचने देता है जो उसे रखती है। आपका application जाँचता है कि उपयोगकर्ता कौन है और वह क्या कर सकता है, फिर एक key पर हस्ताक्षर करता है और हट जाता है; भारी bytes client और storage सर्विस के बीच बहते हैं। नाम उस कार की चाबी से आता है जो आप एक parking valet को देते हैं: यह कार चालू करती है लेकिन डिक्की नहीं खोलती।

## अन्य नाम

पूर्व-हस्ताक्षरित यूआरएल (Presigned URL, अमेज़न S3), हस्ताक्षरित यूआरएल (Signed URL, गूगल क्लाउड स्टोरेज और अधिकांश CDNs), साझा पहुँच हस्ताक्षर या SAS (Shared Access Signature, एज़्योर स्टोरेज)। सामान्य विचार एक [capability](https://en.wikipedia.org/wiki/Capability-based_security) है: token का होना ही अनुमति है।

## उद्देश्य

डेटा हस्तांतरण को application से उसके लिए बनी एक सर्विस पर भार-हस्तांतरित करें, प्राधिकरण निर्णयों को application में रखते हुए और यह सीमित करते हुए कि एक लीक या दुरुपयोग किया token क्या कर सकता है।

## समस्या

एक दावा-processing app बीमा ग्राहकों को वाहन क्षति की फ़ोटो और videos upload करने देता है। फ़ाइलें 3 MB फ़ोटो से 400 MB फ़ोन videos तक हैं। पहला वर्ज़न uploads को API के ज़रिए stream करता है: browser एक multipart form post करता है, एक Node.js सर्विस उसे buffer करती है, मान्य करती है, और object storage में लिखती है।

यह परीक्षण में काम करता है। production में, एक शहर में ओलावृष्टि होती है और हज़ारों ग्राहक एक साथ upload करते हैं। हर upload धीमे mobile connections पर मिनटों तक एक API instance की memory और नेटवर्क बाँधता है। load balancer पर request timeouts लंबे videos को 60 सेकंड पर काट देते हैं। API CPU पर autoscale होता है, जो कम रहता है क्योंकि instances ज़्यादातर sockets पर प्रतीक्षा कर रहे हैं, इसलिए नए instances कभी नहीं आते। इस बीच सामान्य requests (दावा स्थिति जाँचना, एक adjuster से chat करना) uploads के पीछे कतार में लगते हैं। आप एक धीमा, नाज़ुक proxy बनने के लिए compute मूल्य चुका रहे हैं।

स्पष्ट विकल्प, browser को storage खाते की access key देना, सवाल से बाहर है: वह key हर ग्राहक की फ़ाइलें पढ़ और हटा सकती है।

## संदर्भ और प्रभावी कारक

- **bandwidth storage का है।** object stores कम लागत पर विशाल समानांतर हस्तांतरण के लिए डिज़ाइन हैं; application instances नहीं।
- **प्राधिकरण application का है।** केवल आपका कोड जानता है कि ग्राहक 4411 दावा C-982 में फ़ाइलें जोड़ सकता है लेकिन किसी और के दावे में नहीं।
- **credentials गुप्त रहने चाहिए।** खाता keys और सर्विस credentials सर्वर नहीं छोड़ सकते।
- **न्यूनतम विशेषाधिकार।** एक token को एक संसाधन पर एक ऑपरेशन की अनुमति देनी चाहिए, जितना व्यावहारिक हो उतने कम समय के लिए।
- **रद्दीकरण कठिन है।** आत्मनिर्भर हस्ताक्षरित tokens समाप्ति तक मान्य हैं जब तक हस्ताक्षर key या एक संग्रहित नीति न बदली जाए।
- **सत्यापन अभी भी मायने रखता है।** application अब पारगमन में bytes नहीं देखता, इसलिए उसे बाद में उन्हें जाँचना होगा।

## समाधान

client एक संसाधन पर एक ऑपरेशन करने की अनुमति के लिए application से पूछता है। application उपयोगकर्ता को प्रमाणित करता है, अपने नियमों के विरुद्ध request को अधिकृत करता है, और फिर storage सर्विस से एक token बनाने को कहता है (या स्थानीय रूप से अपने credentials उपयोग करता है) जो संसाधन, अनुमत ऑपरेशन, समाप्ति, और content type, अधिकतम आकार, या client IP range जैसी वैकल्पिक बाधाओं को encode करता है। token हस्ताक्षरित है, आमतौर पर एक [HMAC](https://en.wikipedia.org/wiki/HMAC) से, इसलिए storage सर्विस application को वापस कॉल किए बिना उसे सत्यापित कर सकती है। client token को सीधे storage के विरुद्ध उपयोग करता है। अंत में, application पूरे ऑपरेशन के बारे में जानता है, या तो client द्वारा पुष्टि करने से या एक storage इवेंट से, और परिणाम मान्य करता है।

प्रतिभागी:

- **Client**: एक key माँगता है, फिर storage सर्विस के साथ सीधे डेटा हस्तांतरित करता है।
- **Application (key जारीकर्ता)**: प्रमाणित करता है, अधिकृत करता है, दायरा चुनता है, और key पर हस्ताक्षर करता है। वास्तविक credentials रखता है।
- **Storage सर्विस**: हस्ताक्षर सत्यापित करती है, दायरा और समाप्ति लागू करती है, और ऑपरेशन करती है।
- **पूर्णता handler**: सत्यापित और रिकॉर्ड करता है कि client ने वास्तव में क्या किया।

## संरचना

```mermaid
sequenceDiagram
    participant C as Client
    participant A as Application
    participant S as Storage service
    C->>A: Request upload slot for claim C-982 (authenticated)
    A->>A: Authorize user against claim
    A->>A: Sign key: PUT one object, image/jpeg, 10 minutes
    A-->>C: Signed URL and object key
    C->>S: PUT file using signed URL
    S->>S: Verify signature, scope, expiry
    S-->>C: 200 OK
    S-)A: Object-created event
    A->>A: Validate file, attach to claim
```

application दो बार दिखता है और फ़ाइल उससे शून्य बार गुज़रती है। पहली कॉल सस्ती है (JSON के कुछ सौ bytes); महँगा हस्तांतरण client और storage के बीच है, जो पुनःप्रयास, फिर से शुरू होने वाले uploads, और समानांतरवाद एक proxy से कहीं बेहतर संभालता है। अंतिम इवेंट loop बंद करता है ताकि application फ़ाइल को scan, मान्य, और रिकॉर्ड कर सके।

## उदाहरण

यह TypeScript सर्विस दावा attachments के लिए upload और download keys जारी करती है। हस्ताक्षर JavaScript के लिए AWS SDK उपयोग करता है, लेकिन आकार Azure SAS या Google Cloud signed URLs के साथ एक जैसा है। प्राधिकरण application में रहता है; हस्ताक्षरित URL केवल परिणाम encode करता है।

```typescript
import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "node:crypto";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/heic", "video/mp4", "video/quicktime"]);
const UPLOAD_TTL_SECONDS = 10 * 60;
const DOWNLOAD_TTL_SECONDS = 5 * 60;
const MAX_BYTES = 500 * 1024 * 1024;

export class ForbiddenError extends Error {}
export class ValidationError extends Error {}

export interface ClaimsRepository {
  canAddEvidence(userId: string, claimId: string): Promise<boolean>;
  canViewEvidence(userId: string, claimId: string): Promise<boolean>;
  findAttachment(claimId: string, attachmentId: string): Promise<{ objectKey: string; fileName: string } | undefined>;
  recordAttachment(claimId: string, attachment: { id: string; objectKey: string; contentType: string; sizeBytes: number }): Promise<void>;
}

export interface UploadSlot {
  attachmentId: string;
  uploadUrl: string;
  requiredHeaders: Record<string, string>;
  expiresAt: string;
}

export class EvidenceKeyIssuer {
  constructor(
    private readonly s3: S3Client,
    private readonly bucket: string,
    private readonly claims: ClaimsRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async issueUploadKey(userId: string, claimId: string, contentType: string): Promise<UploadSlot> {
    if (!(await this.claims.canAddEvidence(userId, claimId))) throw new ForbiddenError("Not your claim");
    if (!ALLOWED_TYPES.has(contentType)) throw new ValidationError(`Unsupported type ${contentType}`);

    // The server chooses the key; the client never names its own object.
    const attachmentId = randomUUID();
    const objectKey = `incoming/claims/${claimId}/${attachmentId}`;
    const command = new PutObjectCommand({ Bucket: this.bucket, Key: objectKey, ContentType: contentType });
    const uploadUrl = await getSignedUrl(this.s3, command, { expiresIn: UPLOAD_TTL_SECONDS });

    return {
      attachmentId,
      uploadUrl,
      requiredHeaders: { "Content-Type": contentType },
      expiresAt: new Date(this.now().getTime() + UPLOAD_TTL_SECONDS * 1000).toISOString(),
    };
  }

  async issueDownloadKey(userId: string, claimId: string, attachmentId: string): Promise<string> {
    if (!(await this.claims.canViewEvidence(userId, claimId))) throw new ForbiddenError("Not your claim");
    const attachment = await this.claims.findAttachment(claimId, attachmentId);
    if (!attachment) throw new ValidationError("No such attachment");

    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: attachment.objectKey,
      ResponseContentDisposition: `attachment; filename="${attachment.fileName.replace(/"/g, "")}"`,
    });
    return getSignedUrl(this.s3, command, { expiresIn: DOWNLOAD_TTL_SECONDS });
  }

  // Called from a storage event or from the client's "upload finished" call. Never trust the client's word alone.
  async confirmUpload(claimId: string, attachmentId: string): Promise<void> {
    const objectKey = `incoming/claims/${claimId}/${attachmentId}`;
    const head = await this.s3.send(new HeadObjectCommand({ Bucket: this.bucket, Key: objectKey }));
    const size = head.ContentLength ?? 0;
    const type = head.ContentType ?? "";

    if (size === 0 || size > MAX_BYTES) throw new ValidationError(`Rejected size ${size}`);
    if (!ALLOWED_TYPES.has(type)) throw new ValidationError(`Rejected type ${type}`);

    await this.claims.recordAttachment(claimId, { id: attachmentId, objectKey, contentType: type, sizeBytes: size });
  }
}
```

browser एक slot माँगता है, सीधे upload करता है, और फिर API को बताता है कि वह हो गया। API कभी फ़ाइल bytes को नहीं छूता।

```typescript
export async function uploadEvidence(apiBase: string, claimId: string, file: File, authToken: string): Promise<string> {
  const slotResponse = await fetch(`${apiBase}/claims/${claimId}/evidence/upload-slots`, {
    method: "POST",
    headers: { Authorization: `Bearer ${authToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ contentType: file.type }),
  });
  if (!slotResponse.ok) throw new Error(`Could not get upload slot: HTTP ${slotResponse.status}`);
  const slot = (await slotResponse.json()) as { attachmentId: string; uploadUrl: string; requiredHeaders: Record<string, string> };

  const put = await fetch(slot.uploadUrl, { method: "PUT", headers: slot.requiredHeaders, body: file });
  if (!put.ok) throw new Error(`Upload rejected by storage: HTTP ${put.status}`);

  const confirm = await fetch(`${apiBase}/claims/${claimId}/evidence/${slot.attachmentId}/complete`, {
    method: "POST",
    headers: { Authorization: `Bearer ${authToken}` },
  });
  if (!confirm.ok) throw new Error(`Upload not accepted: HTTP ${confirm.status}`);
  return slot.attachmentId;
}
```

एक presigned `PUT` स्वयं एक अधिकतम आकार लागू नहीं कर सकता, इसलिए उदाहरण बाद में आकार जाँचता है; जहाँ सर्विस समर्थन करती है, `content-length-range` शर्त वाली एक presigned `POST` नीति बहुत बड़े uploads को दरवाज़े पर अस्वीकार करती है। infrastructure के हिसाब से, bucket सारी सार्वजनिक पहुँच रोकता है, उसमें एक CORS नियम है जो आपके web origin से `PUT` की अनुमति देता है, और object-created इवेंट को एक कतार पर भेजता है जो फ़ाइल के `incoming/` से बाहर जाने से पहले `confirmUpload` और एक malware scan शुरू करती है।

## कब उपयोग करें

- clients बड़ी फ़ाइलें (media, backups, exports, datasets) upload या download करते हैं और उन्हें proxy करना application क्षमता बाँध देगा।
- आपको किसी के साथ एक निजी फ़ाइल अस्थायी रूप से साझा करनी है, जैसे एक email में एक download link जो एक दिन में समाप्त होता है।
- एक तृतीय पक्ष (एक साझेदार, एक processing सर्विस) को खाता credentials प्राप्त किए बिना एक object या एक कतार तक संक्षिप्त पहुँच चाहिए।
- अविश्वसनीय नेटवर्कों पर mobile clients storage सर्विस के फिर से शुरू होने वाले या multipart upload समर्थन से लाभ उठाते हैं।
- निजी फ़ाइलें [स्टैटिक कंटेंट होस्टिंग](../स्टैटिक-कंटेंट-होस्टिंग/) में सार्वजनिक assets के बगल में बैठती हैं और सार्वजनिक नहीं होनी चाहिए।

## कब उपयोग न करें

- हर read को सूक्ष्म, प्रति-request जाँचें चाहिए (पंक्ति-स्तर filtering, watermarking, redaction) जिनका storage सर्विस मूल्यांकन नहीं कर सकती; application या एक [गेटकीपर](../गेटकीपर/) को डेटा पथ में रखें।
- आपको अलग उपयोगकर्ताओं के लिए तुरंत पहुँच रद्द करने में सक्षम होना है; आत्मनिर्भर हस्ताक्षरित URLs समाप्ति तक मान्य रहते हैं।
- फ़ाइलें छोटी और कम हैं, इसलिए उन्हें proxy करने में लगभग कुछ नहीं लगता और एक सरल code path रहता है।
- डेटा को कहीं उतरने से पहले पारगमन में निरीक्षण या रूपांतरित करना होगा (ऐसी keys से encryption जिन्हें client को नहीं देखना चाहिए, प्रारूप रूपांतरण)।
- आपको उपयोगकर्ता पहचान के साथ हर अलग read के audit रिकॉर्ड चाहिए, और storage सर्विस केवल token log करती है, उसके पीछे के उपयोगकर्ता को नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| application अब bytes आगे नहीं बढ़ाता, इसलिए क्षमता और लागत तेज़ी से गिरती हैं | URL रखने वाला कोई भी इसे समाप्ति तक उपयोग कर सकता है |
| storage सर्विस का scale, समानांतरवाद, और फिर से शुरू होने वाले हस्तांतरण उपयोग करता है | रद्दीकरण मोटा है: हस्ताक्षर key या एक संग्रहित पहुँच नीति बदलें |
| खाता credentials कभी सर्वर नहीं छोड़ते | सत्यापन बाद में जाता है, इसलिए आपको एक संगरोध चरण चाहिए |
| दायरा और जीवनकाल एक लीक token की क्षति सीमित करते हैं | सही करने को दो-चरण client प्रवाह और CORS कॉन्फ़िगरेशन |
| खाते बनाए बिना तृतीय पक्षों के साथ साझा करने के लिए काम करता है | हस्ताक्षरित URLs logs, browser इतिहास, और `Referer` headers से लीक होते हैं |

केंद्रीय तनाव सुविधा और नियंत्रण के बीच है। एक लंबी, व्यापक key clients के लिए आसान और दुरुपयोग में आसान है; एक object पर एक मिनट के लिए मान्य key सुरक्षित है लेकिन clients को बार-बार वापस आने पर मजबूर करती है और धीमे uploads पर विफल होती है। सबसे संकीर्ण दायरा चुनें जो एक उपयोगकर्ता क्रिया से मेल खाए, और एक जीवनकाल जो एक ख़राब नेटवर्क पर एक यथार्थवादी हस्तांतरण और एक गुंजाइश को कवर करे। फिर token के फिर भी लीक होने के लिए डिज़ाइन करें: सर्वर-चुने object नाम, एक संगरोध क्षेत्र, और पूर्णता पर सत्यापन का मतलब है एक चोरी हुआ upload URL एक हमलावर को कुछ मिनटों के लिए एक संगरोधित स्थान में एक फ़ाइल डालने देता है, जो एक परेशानी है और एक सेंध नहीं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **सर्वर को object नाम चुनने दें।** कभी client-प्रदत्त path पर हस्ताक्षर न करें; इसी तरह उपयोगकर्ता एक-दूसरे की फ़ाइलें overwrite करते हैं।
- **सर्विस जो कुछ भी अनुमति देती है उसे बाँधें।** ऑपरेशन, अकेला object, content type, समाप्ति, और जहाँ समर्थित हो, आकार range, IP range, और केवल HTTPS।
- **uploads को संगरोध करें।** एक `incoming/` prefix में लिखें, फिर scan, मान्य, और स्थानांतरित करें। processing सर्विसों को केवल मान्य क्षेत्र से पढ़ना चाहिए।
- **URLs को logs से बाहर रखें।** हस्ताक्षरित URLs अपना हस्ताक्षर query string में ढोते हैं। उन्हें application logs में redact करें और उनसे link करने वाले pages पर `Referrer-Policy` सेट करें।
- **रद्दीकरण की योजना बनाएँ।** Azure संग्रहित पहुँच नीतियों का समर्थन करता है जिन्हें आप SAS tokens को अमान्य करने के लिए बदल सकते हैं; S3 presigned URLs तब काम करना बंद करते हैं जब हस्ताक्षर credentials समाप्त या रद्द होते हैं, इसलिए अल्पकालिक role credentials से हस्ताक्षर उनके जीवन को सीमित करता है। एक घटना से पहले अपनी सर्विस का तंत्र जानें।
- **छोटे जीवनकाल, घड़ियाँ मेल में।** समाप्ति storage सर्विस की घड़ी से जाँची जाती है; थोड़ी विषमता की अनुमति दें लेकिन ज़्यादा नहीं।
- **केवल storage नहीं।** वही विचार कतारों और event hubs पर लागू होता है, जहाँ एक दायरे वाला token एक device को केवल एक कतार में भेजने देता है।
- **समाप्त और छेड़छाड़ किए URLs से टेस्ट करें।** assert करें कि key, method, या content type बदलने से storage request अस्वीकार करता है।

## ज्ञात उपयोग

- अमेज़न S3 presigned URLs और presigned `POST` नीतियाँ।
- एज़्योर Storage shared access signatures (service, account, और user delegation SAS)।
- गूगल Cloud Storage signed URLs और signed policy documents।
- सीडीएन signed URLs और signed cookies (उदाहरण के लिए Amazon CloudFront पर) भुगतान या निजी video के लिए।
- अपलोड widgets और फ़ाइल-साझाकरण उत्पाद जो समाप्त होने वाले download links देते हैं।

## संबंधित पैटर्न

- [स्टैटिक कंटेंट होस्टिंग](../स्टैटिक-कंटेंट-होस्टिंग/): storage से सार्वजनिक फ़ाइलें सेवा देता है; वैले की उसी स्थान पर निजी वाली संभालता है।
- [एक्सेस टोकन](../एक्सेस-टोकन/): आपकी सर्विसों को सिद्ध करता है कि एक कॉलर कौन है; एक वैले की पहचान से स्वतंत्र, सिद्ध करती है कि कौन सी एक क्रिया अनुमत है।
- [गेटकीपर](../गेटकीपर/): उल्टा चुनाव, हर request का निरीक्षण करने के लिए डेटा पथ में एक broker रखना।
- [फ़ेडरेटेड आइडेंटिटी](../फ़ेडरेटेड-आइडेंटिटी/): application के key जारी करने का निर्णय लेने से पहले उपयोगकर्ता को प्रमाणित करता है।
- [सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/): वैले keys पर हस्ताक्षर करने वाली खाता keys को संग्रहित और बदलता है।
- [एसिंक्रोनस रिक्वेस्ट-रिप्लाई](../एसिंक्रोनस-रिक्वेस्ट-रिप्लाई/): एक स्वाभाविक साथी जब upload लंबी processing शुरू करता है जिसके लिए client poll करता है।
- [गेटवे ऑफ़लोडिंग](../गेटवे-ऑफ़लोडिंग/): cross-cutting काम को infrastructure पर ले जाता है; वैले की डेटा हस्तांतरण को ही ले जाती है।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Valet Key pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/valet-key>
- Microsoft, “Grant limited access to data with shared access signatures (SAS)”, Azure दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/storage/common/storage-sas-overview>
- Amazon Web Services, “Sharing objects with presigned URLs”, Amazon S3 User Guide। <https://docs.aws.amazon.com/AmazonS3/latest/userguide/ShareObjectPreSignedURL.html>
- Amazon Web Services, “Uploading objects with presigned URLs”, Amazon S3 User Guide। <https://docs.aws.amazon.com/AmazonS3/latest/userguide/PresignedUrlUploadObject.html>
- Google Cloud, “Signed URLs”, Cloud Storage दस्तावेज़ीकरण। <https://cloud.google.com/storage/docs/access-control/signed-urls>
- Alex Homer, John Sharp, Larry Brader, Masashi Narumoto, और Trent Swanson, *Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*, Microsoft patterns & practices, 2014।
- Wikipedia, “Capability-based security”। <https://en.wikipedia.org/wiki/Capability-based_security>
