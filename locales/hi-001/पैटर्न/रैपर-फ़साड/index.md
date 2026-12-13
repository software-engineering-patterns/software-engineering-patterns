---
title: रैपर फ़साड
slug: रैपर-फ़साड
category: object-oriented-design
kind: pattern
summary: एक निम्न-स्तरीय, फ़ंक्शन-आधारित API (जैसे ऑपरेटिंग सिस्टम कॉल) को छोटी, सुसंगत, टाइप-सुरक्षित क्लासों में एनकैप्सुलेट करें जो आपके लिए हैंडल, एरर और सफ़ाई का प्रबंधन करती हैं।
aliases:
  - रैपर फ़साड
  - Wrapper Facade
tags:
  - posa
  - encapsulation
  - portability
  - resource-management
related:
  - फ़साड
  - अडैप्टर
  - गेटवे
  - प्रॉक्सी
  - सूचना-छिपाना
  - एंटी-करप्शन-लेयर
  - मॉड्यूल
---
# रैपर फ़साड

## सारांश

एक रैपर फ़साड एक निम्न-स्तरीय, गैर-ऑब्जेक्ट-ओरिएंटेड API (कच्ची ऑपरेटिंग सिस्टम कॉल, एक C लाइब्रेरी, पूर्णांक हैंडल और एरर कोड वाली एक नेटिव बाइंडिंग) लेता है और संबंधित फ़ंक्शन और उनके साझा डेटा को एक टाइप-सुरक्षित इंटरफ़ेस वाली एक छोटी क्लास में लपेटता है। क्लास हैंडल की मालिक होती है, एरर कोड को एक्सेप्शन में बदलती है, और सफ़ाई की गारंटी देती है। एक पारंपरिक [फ़साड](../फ़साड/) के विपरीत, यह एक बड़े सबसिस्टम को एक सरल के पीछे नहीं छिपाता; यह प्रिमिटिव फ़ंक्शन के एक समूह को मेथड-दर-मेथड एक सुरक्षित, पोर्टेबल, ऑब्जेक्ट-आकार की त्वचा देता है। यह पैटर्न *Pattern-Oriented Software Architecture, Volume 2* (POSA2) और ACE (ADAPTIVE Communication Environment) टूलकिट से आता है, जहाँ सॉकेट, थ्रेड, म्यूटेक्स और फ़ाइलों के लिए रैपर फ़साड फ़्रेमवर्क की सबसे निचली परत बनाते हैं।

## उद्देश्य

किसी मौजूदा गैर-ऑब्जेक्ट-ओरिएंटेड API द्वारा दिए गए फ़ंक्शन और डेटा को अधिक संक्षिप्त, मज़बूत, पोर्टेबल, रखरखाव योग्य और सुसंगत ऑब्जेक्ट-ओरिएंटेड क्लास इंटरफ़ेस के भीतर एनकैप्सुलेट करना।

## समस्या

एक वेयरहाउस सर्विस की कल्पना करें जो स्टॉक गतिविधियों का एक केवल-जोड़ने वाला जर्नल स्थानीय डिस्क पर रखती है, ताकि क्रैश के बाद अपनी स्टेट फिर से बना सके। टिकाऊपन के लिए यह Node.js के निम्न-स्तरीय, डिस्क्रिप्टर-आधारित फ़ाइल API का उपयोग करती है: `openSync` एक पूर्णांक लौटाता है, `writeSync` वह पूर्णांक लेता है, `fsyncSync` उसे फ़्लश करता है, `closeSync` उसे छोड़ता है।

पहला संस्करण तीन जगहों पर इनलाइन लिखा गया है: गतिविधि रिकॉर्डर, रात्रिकालीन कॉम्पैक्शन जॉब, और एक सपोर्ट टूल जो जर्नल को फिर से चलाता है। हर एक फ़ाइल को थोड़ी अलग फ़्लैग स्ट्रिंग (`"a"`, `"a+"`, `"as"`) के साथ खोलता है, और एक `fsync` करना भूल जाता है, इसलिए एक बिजली कटौती गतिविधियों के आख़िरी कुछ सेकंड खो देती है। कॉम्पैक्शन जॉब जब भी कोई राइट एरर फेंकता है तो एक डिस्क्रिप्टर लीक करता है, क्योंकि `closeSync` कॉल एक `finally` में होने के बजाय राइट के बाद बैठी है। प्रोडक्शन में कुछ हफ़्तों बाद प्रोसेस ऑपरेटिंग सिस्टम की खुली-फ़ाइल सीमा से टकराती है और रात 3 बजे क्रैश हो जाती है।

किसी भी अलग कॉल में कुछ गलत नहीं था। समस्या यह है कि API आपको एक नंगा पूर्णांक और नियमों की एक सूची (“हमेशा बंद करो”, “स्वीकार करने से पहले fsync करो”, “राइट आंशिक हो सकता है”, “इन फ़्लैग का यह मतलब है”) सौंपता है और हर कॉलर पर उनका पालन करने का भरोसा करता है। पूर्णांक नहीं जानते कि वे फ़ाइल डिस्क्रिप्टर हैं, कंपाइलर एक डिस्क्रिप्टर को एक बाइट गिनती से अलग नहीं बता सकता, और कुछ भी सफ़ाई को प्राप्ति से नहीं बाँधता। दूसरे प्लेटफ़ॉर्म पर नियम फिर अलग हैं, जो हर इनलाइन उपयोग को होने की प्रतीक्षा में एक पोर्टेबिलिटी बग बनाता है।

## संदर्भ और प्रभावी कारक

- **निम्न-स्तरीय API शक्तिशाली और क्षमाहीन हैं।** वे ठीक वही उजागर करते हैं जो ऑपरेटिंग सिस्टम या लाइब्रेरी देती है, उसके दुरुपयोग के हर तरीके सहित।
- **हैंडल बिना टाइप के हैं।** एक फ़ाइल डिस्क्रिप्टर, एक सॉकेट और एक सेमाफ़ोर सभी पूर्णांक हैं; उन्हें मिलाना ठीक से कंपाइल होता है।
- **एरर असंगत तरीकों से आते हैं।** रिटर्न कोड, `errno` वैल्यू, प्रहरी परिणाम, या प्लेटफ़ॉर्म-विशिष्ट कोड वाले एक्सेप्शन।
- **सफ़ाई की गारंटी होनी चाहिए।** लीक हुए हैंडल किसी सीमा से टकराने तक अदृश्य होते हैं, फिर विनाशकारी।
- **पोर्टेबिलिटी।** एक ही अवधारणा (एक फ़ाइल, एक म्यूटेक्स, एक सॉकेट) की अलग प्लेटफ़ॉर्म पर अलग कॉल हैं।
- **दक्षता।** लपेटने से सार्थक ओवरहेड नहीं जुड़ना चाहिए; ये कॉल अक्सर गर्म रास्तों पर होती हैं।
- **आपको फिर भी शक्ति चाहिए।** निम्न-स्तरीय API को पूरी तरह छिपाना उन्नत उपयोगों को असंभव बनाता है।

## समाधान

एक ही प्रकार के हैंडल पर काम करने वाले निम्न-स्तरीय फ़ंक्शन के हर सुसंगत समूह के लिए, एक क्लास लिखें। क्लास हैंडल को private स्टेट के रूप में रखती है, हर सार्थक ऑपरेशन के लिए एक मेथड उजागर करती है, एरर को एक जगह एक्सेप्शन (या रिज़ल्ट टाइप) में बदलती है, और हैंडल छोड़ने को ऑब्जेक्ट के जीवनकाल से बाँधती है। रैपर को पतला रखें: मेथड बॉडी छोटी हों, अधिकतर कॉल आगे भेजने वाली, ताकि रैपर नीति के बजाय सुरक्षा जोड़े।

प्रतिभागी हैं:

- **फ़ंक्शन**: मौजूदा निम्न-स्तरीय API, जैसे `open`, `write`, `fsync` और `close`।
- **रैपर फ़साड**: एक या अधिक क्लासें जो हर एक संबंधित फ़ंक्शन के एक समूह और उनके साझा हैंडल को एनकैप्सुलेट करती हैं। उनके मेथड फ़ंक्शन को आगे भेजते हैं, परिणाम जाँचते हैं, और हैंडल का प्रबंधन करते हैं।
- **क्लाइंट**: एप्लिकेशन कोड जो कच्चे फ़ंक्शन के बजाय रैपर फ़साड का उपयोग करता है।

POSA2 कई कार्यान्वयन गतिविधियाँ सूचीबद्ध करता है जो पैटर्न को काम करवाती हैं: फ़ंक्शन को सुसंगत क्लासों में समूहित करना, एक एरर-संचालन तंत्र चुनना, उन टाइप को परिभाषित करना जिन्हें निम्न-स्तरीय API निहित छोड़ता है, और तय करना कि कौन-से निम्न-स्तरीय निकास रास्ते रखने हैं। नियतात्मक सफ़ाई वाली भाषाओं में इसका मतलब [resource acquisition is initialization](https://en.wikipedia.org/wiki/Resource_acquisition_is_initialization) (RAII) मुहावरे को लागू करना भी है; TypeScript स्पष्ट रिसोर्स प्रबंधन (`using` घोषणाएँ और `Symbol.dispose`) के साथ क़रीब आता है, जो TypeScript 5.2 में पेश हुआ।

## संरचना

```mermaid
classDiagram
    class JournalFile {
        -fd: number
        -closed: boolean
        +openForAppend(path, options)$ JournalFile
        +append(data) void
        +sync() void
        +size() number
        +close() void
        +[Symbol.dispose]() void
    }
    class FileSystemError {
        +code: string
        +path: string
        +operation: string
    }
    class fs {
        <<low-level API>>
        +openSync(path, flags) number
        +writeSync(fd, buffer, offset, length) number
        +fsyncSync(fd) void
        +fstatSync(fd) Stats
        +closeSync(fd) void
    }
    class MovementRecorder {
        +record(movement) void
    }
    MovementRecorder ..> JournalFile : uses
    JournalFile ..> fs : forwards to
    JournalFile ..> FileSystemError : throws
```

गतिविधि रिकॉर्डर जैसे क्लाइंट केवल `JournalFile` देखते हैं। इसका हर मेथड एक या दो निम्न-स्तरीय कॉल आगे भेजता है, परिणाम जाँचता है, और विफलता पर एक समान `FileSystemError` फेंकता है। डिस्क्रिप्टर कभी क्लास नहीं छोड़ता, इसलिए उसे किसी दूसरे पूर्णांक से भ्रमित नहीं किया जा सकता, बंद होने के बाद उपयोग नहीं किया जा सकता, या लीक नहीं किया जा सकता।

## उदाहरण

नीचे का रैपर फ़साड Node.js के `node:fs` मॉड्यूल से पाँच डिस्क्रिप्टर-आधारित फ़ंक्शन एनकैप्सुलेट करता है। यह आंशिक राइट संभालता है, एक टाइप किए गए विकल्प ऑब्जेक्ट के ज़रिए फ़्लैग चुनावों को स्पष्ट बनाता है, एरर को एक बार बदलता है, और `using` को सपोर्ट करता है ताकि डिस्क्रिप्टर हमेशा छोड़ा जाए।

```typescript
import { openSync, writeSync, fsyncSync, fstatSync, closeSync, constants } from "node:fs";

const { O_WRONLY, O_APPEND, O_CREAT, O_SYNC } = constants;

export class FileSystemError extends Error {
  constructor(
    readonly operation: string,
    readonly path: string,
    readonly code: string,
    cause: unknown,
  ) {
    super(`${operation} failed for ${path}: ${code}`, { cause });
    this.name = "FileSystemError";
  }
}

export interface AppendOptions {
  /** Flush every write to stable storage before returning. */
  durable: boolean;
  /** Create the file if it does not exist. */
  create: boolean;
}

export class JournalFile implements Disposable {
  private closed = false;

  private constructor(private readonly fd: number, readonly path: string) {}

  static openForAppend(path: string, options: AppendOptions): JournalFile {
    // Bit flags replace the error-prone string modes; O_SYNC is POSIX-specific.
    const flags = O_WRONLY | O_APPEND | (options.create ? O_CREAT : 0) | (options.durable ? O_SYNC : 0);
    const fd = JournalFile.call("open", path, () => openSync(path, flags, 0o640));
    return new JournalFile(fd, path);
  }

  append(data: string | Uint8Array): void {
    const buffer = typeof data === "string" ? Buffer.from(data, "utf8") : Buffer.from(data);
    let offset = 0;
    while (offset < buffer.length) {
      // writeSync may write fewer bytes than asked; loop until done.
      offset += this.guarded("write", () => writeSync(this.fd, buffer, offset, buffer.length - offset));
    }
  }

  sync(): void {
    this.guarded("fsync", () => fsyncSync(this.fd));
  }

  size(): number {
    return this.guarded("fstat", () => fstatSync(this.fd).size);
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    JournalFile.call("close", this.path, () => closeSync(this.fd));
  }

  [Symbol.dispose](): void {
    this.close();
  }

  private guarded<T>(operation: string, fn: () => T): T {
    if (this.closed) throw new FileSystemError(operation, this.path, "EBADF", new Error("file is closed"));
    return JournalFile.call(operation, this.path, fn);
  }

  private static call<T>(operation: string, path: string, fn: () => T): T {
    try {
      return fn();
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code ?? "UNKNOWN";
      throw new FileSystemError(operation, path, code, error);
    }
  }
}
```

क्लाइंट कोड अब उस डोमेन की तरह पढ़ा जाता है जिसकी वह सेवा करता है। डिस्क्रिप्टर, फ़्लैग स्ट्रिंग, आंशिक-राइट लूप और एरर रूपांतरण नज़र से ओझल हैं, और `using` फ़ाइल को तब भी छोड़ता है जब कोई एक्सेप्शन बच निकलता है:

```typescript
interface StockMovement {
  sku: string;
  delta: number;
  reason: "receipt" | "pick" | "adjustment";
  at: string;
}

export function recordMovements(journalPath: string, movements: readonly StockMovement[]): number {
  using journal = JournalFile.openForAppend(journalPath, { durable: true, create: true });
  for (const movement of movements) {
    journal.append(JSON.stringify(movement) + "\n");
  }
  return journal.size(); // closed automatically when the function exits, even on error
}

try {
  const bytes = recordMovements("/var/lib/warehouse/movements.jsonl", [
    { sku: "PALLET-7", delta: 40, reason: "receipt", at: new Date().toISOString() },
    { sku: "PALLET-7", delta: -3, reason: "pick", at: new Date().toISOString() },
  ]);
  console.log(`journal is now ${bytes} bytes`);
} catch (error) {
  if (error instanceof FileSystemError && error.code === "ENOSPC") {
    alertOperations("Warehouse journal disk is full");
  }
  throw error;
}

declare function alertOperations(message: string): void;
```

`using` घोषणा के लिए `esnext.disposable` लाइब्रेरी (या उसे शामिल करने वाली एक `lib` सेटिंग) के साथ TypeScript 5.2 या बाद का संस्करण और एक ऐसा रनटाइम चाहिए जो `Symbol.dispose` देता हो, जैसे हाल के Node.js संस्करण। जहाँ वे उपलब्ध नहीं हैं, वहाँ एक स्पष्ट `close()` के साथ बॉडी के चारों ओर एक `try`/`finally` वही गारंटी देता है।

दो विवरण मायने रखते हैं। पहला, यह अब भी पतला है: `append`, `sync`, `size` और `close` हर एक एक निम्न-स्तरीय फ़ंक्शन से मैप होता है, इसलिए अंतर्निहित API जानने वाला कोई भी अनुमान लगा सकता है कि रैपर क्या करता है। दूसरा, यह एक डोमेन ऑब्जेक्ट नहीं है। यह स्टॉक गतिविधियों के बारे में कुछ नहीं जानता; वह उसके ऊपर के कोड में होता है, जहाँ एक समृद्ध [गेटवे](../गेटवे/) या रिपॉज़िटरी रहेगा।

## कब उपयोग करें

- आपका कोड एक ऑपरेटिंग सिस्टम, एक C लाइब्रेरी, या एक नेटिव बाइंडिंग को कॉल करता है जो कच्चे हैंडल, फ़्लैग और एरर कोड का उपयोग करती है।
- वही निम्न-स्तरीय क्रम (खोलो, कॉन्फ़िगर करो, उपयोग करो, छोड़ो) कई जगहों पर दोहराया जाता है और बार-बार सूक्ष्म रूप से गलत होता है।
- आपको एक कोडबेस को कई प्लेटफ़ॉर्म पर चलाना है जिनके निम्न-स्तरीय API अलग हैं।
- आप चाहते हैं कि रिसोर्स लीक कोड रिव्यू के बजाय निर्माण से ही असंभव हों।
- आप एक फ़्रेमवर्क बना रहे हैं जिसकी ऊँची परतों को कभी एक कच्चा हैंडल नहीं देखना चाहिए, जैसे ACE अपने रिएक्टर और एक्सेप्टर को सॉकेट और इवेंट रैपर के ऊपर बनाता है।

## कब उपयोग न करें

- API पहले से ऑब्जेक्ट-ओरिएंटेड और सुरक्षित है। Node.js के promise-आधारित `FileHandle` को उन्हीं मेथड वाली एक और क्लास में लपेटना एक परत जोड़ता है और कुछ नहीं।
- आप एक पूरे सबसिस्टम को कुछ उच्च-स्तरीय ऑपरेशन में सरल बनाना चाहते हैं। वह एक [फ़साड](../फ़साड/) है, और उसे कई कॉल छिपाने और जोड़ने की अनुमति है।
- आपको एक मौजूदा इंटरफ़ेस को एक अलग इंटरफ़ेस के अनुरूप बनाना है जिसकी आपका कोड अपेक्षा करता है। वह एक [अडैप्टर](../अडैप्टर/) है।
- आप किसी बाहरी सिस्टम के मॉडल को अपने डोमेन की भाषा में अनुवाद करना चाहते हैं। वह एक [गेटवे](../गेटवे/) या एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) है, जो डोमेन अर्थ रखते हैं जिससे एक रैपर फ़साड जानबूझकर बचता है।
- आप निम्न-स्तरीय कॉल का उपयोग ठीक एक जगह करते हैं। दूसरा कॉलर आने तक एक अच्छी टिप्पणी वाला फ़ंक्शन काफ़ी है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| टाइप-सुरक्षित हैंडल; दुरुपयोग कंपाइल समय पर या एक स्पष्ट एरर के साथ विफल होता है | सीखने और रखरखाव के लिए एक और परत |
| ऑब्जेक्ट जीवनकाल या `using` के ज़रिए गारंटीकृत सफ़ाई | जब अंतर्निहित API फ़ीचर जोड़ता है तो रैपर पीछे रह जाते हैं |
| एरर बदलने और आंशिक राइट जैसी विचित्रताएँ संभालने की एक जगह | पतले रैपर लोगों को नीति जोड़ने के लिए ललचाते हैं, उन्हें मोटे, राय-भरे बना देते हैं |
| आसान पोर्टिंग: हर प्लेटफ़ॉर्म के लिए केवल रैपर बदलता है | हैंडल छिपाना उन्नत उपयोगों को रोक सकता है जब तक आप एक निकास रास्ता न दें |
| ऊँची परतें सरल हो जाती हैं और एक छोटे इंटरफ़ेस के विरुद्ध टेस्ट योग्य होती हैं | थोड़ा कॉल ओवरहेड, आमतौर पर नगण्य |

केंद्रीय तनाव सुरक्षा और पारदर्शिता के बीच है। रैपर जितना अधिक लागू करता है (हमेशा fsync, हमेशा बंद, कभी डिस्क्रिप्टर उजागर नहीं), उसके उपयोगकर्ता उतने ही सुरक्षित और सरल होते हैं, और कुछ ऐसा करना उतना ही कठिन होता है जिसका रैपर के लेखक ने अनुमान नहीं लगाया। रैपर फ़साड को पतला और अनुमान योग्य रखें, अंतर्निहित ऑपरेशन को दर्शाएँ, और नीति (प्रतिधारण, फ़ॉर्मेट, रीट्राई) को ऊपर की परतों में धकेलें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हेडर फ़ाइल से नहीं, हैंडल से समूहित करें।** हर प्रकार के रिसोर्स (फ़ाइल, सॉकेट, म्यूटेक्स, प्रोसेस) के लिए एक क्लास हर रैपर को सुसंगत रखती है।
- **एरर को ठीक एक फ़ंक्शन में बदलें।** ऊपर का private `call` हेल्पर एकमात्र जगह है जो जानता है कि अंतर्निहित API विफलता की रिपोर्ट कैसे करता है।
- **अमान्य स्टेट को अप्रदर्शनीय बनाएँ।** एक private कंस्ट्रक्टर और एक स्टैटिक फ़ैक्टरी का मतलब है कि एक `JournalFile` बंद होने तक हमेशा एक खुला डिस्क्रिप्टर रखता है।
- **close को आइडेम्पोटेंट बनाएँ।** दोहरे-close बग आम हैं; एक फ़्लैग से रक्षा करना एक ऐसे डिस्क्रिप्टर नंबर को बंद करने से बचाती है जिसे ऑपरेटिंग सिस्टम ने पहले ही फिर से उपयोग कर लिया हो।
- **एक निकास रास्ता सावधानी से दें।** अगर कॉलर को वास्तव में कच्चा हैंडल चाहिए (उदाहरण के लिए, उसे किसी दूसरी नेटिव लाइब्रेरी को पास करने के लिए), तो उसे एक स्पष्ट नाम वाले मेथड के ज़रिए उजागर करें और जोखिमों को दस्तावेज़ित करें।
- **ब्लॉकिंग व्यवहार न छिपाएँ।** अगर लपेटी गई कॉल सिंक्रोनस हैं, तो नामों या दस्तावेज़ में ऐसा कहें; Node.js में, सिंक्रोनस फ़ाइल कॉल इवेंट लूप को ब्लॉक करती हैं।
- **फ़ॉल्ट इंजेक्शन से टेस्ट करें।** एक नकली निम्न-स्तरीय मॉड्यूल इंजेक्ट करें जो छोटे राइट, `ENOSPC` और `EINTR`-शैली के एरर लौटाता है, यह साबित करने के लिए कि रैपर उन्हें संभालता है।

## ज्ञात उपयोग

- POSIX और Win32 सिस्टम कॉल पर ACE टूलकिट के रैपर फ़साड (`ACE_SOCK_Stream`, `ACE_Thread_Mutex`, `ACE_Process` और अन्य), जिनसे POSA2 ने पैटर्न निकाला।
- Node.js की `fs/promises` `FileHandle` क्लास पूर्णांक फ़ाइल डिस्क्रिप्टर लपेटती है, हाल के संस्करणों में async डिस्पोज़ल सपोर्ट करती है, और एरर की एक समान रूप से रिपोर्ट करती है।
- Java का `java.io.FileOutputStream` और `java.net.Socket` नेटिव डिस्क्रिप्टर लपेटते हैं और उन्हें `AutoCloseable` के ज़रिए बंद करते हैं।
- .NET का `SafeHandle` और `FileStream` गारंटीकृत छोड़ने के साथ Win32 और POSIX हैंडल लपेटते हैं।
- C++ स्टैंडर्ड लाइब्रेरी का `std::thread` और `std::mutex` RAII के साथ प्लेटफ़ॉर्म थ्रेडिंग API लपेटते हैं।

## संबंधित पैटर्न

- [फ़साड](../फ़साड/): एक पूरे सबसिस्टम को सरल बनाता है; एक रैपर फ़साड फ़ंक्शन के एक समूह को मोटे तौर पर हर फ़ंक्शन के लिए एक मेथड से लपेटता है और सरलीकरण के बजाय सुरक्षा जोड़ता है।
- [अडैप्टर](../अडैप्टर/): एक इंटरफ़ेस को उस दूसरे में बदलता है जिसकी एक क्लाइंट अपेक्षा करता है; एक रैपर फ़साड वहाँ एक ऑब्जेक्ट इंटरफ़ेस बनाता है जहाँ कोई नहीं था।
- [गेटवे](../गेटवे/): एक बाहरी रिसोर्स को एप्लिकेशन के शब्दों में एक इंटरफ़ेस से लपेटता है; यह अक्सर रैपर फ़साड के ऊपर बैठता है।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): डोमेन मॉडल के बीच अनुवाद करता है; एक रैपर फ़साड से कहीं मोटी परत।
- [प्रॉक्सी](../प्रॉक्सी/): उसी इंटरफ़ेस वाले एक ऑब्जेक्ट का स्थान लेता है; एक रैपर फ़साड फ़ंक्शन लपेटता है, ऑब्जेक्ट नहीं।
- [सूचना छिपाना](../सूचना-छिपाना/): रैपर हैंडल प्रतिनिधित्व और प्लेटफ़ॉर्म अंतर छिपाता है।
- [मॉड्यूल](../मॉड्यूल/): क्लास के बिना भाषाओं में, private स्टेट वाला एक मॉड्यूल रैपर फ़साड की भूमिका निभा सकता है।

## संदर्भ और आगे पढ़ने के लिए

- Douglas C. Schmidt, Michael Stal, Hans Rohnert और Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000। मानक Wrapper Facade विवरण। <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt, “Wrapper Facade: A Structural Pattern for Encapsulating Functions within Classes”, *C++ Report*, 1999।
- Douglas C. Schmidt और Stephen D. Huston, *C++ Network Programming, Volume 1: Mastering Complexity with ACE and Patterns*, Addison-Wesley, 2001। सॉकेट, थ्रेड और सिंक्रोनाइज़ेशन पर रैपर फ़साड लागू करती है।
- The ADAPTIVE Communication Environment (ACE)। <https://www.dre.vanderbilt.edu/~schmidt/ACE.html>
- Node.js दस्तावेज़, “File system”। <https://nodejs.org/api/fs.html>
- TypeScript 5.2 रिलीज़ नोट्स, “using Declarations and Explicit Resource Management”। <https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-2.html>
- Wikipedia, “Resource acquisition is initialization”। <https://en.wikipedia.org/wiki/Resource_acquisition_is_initialization>
