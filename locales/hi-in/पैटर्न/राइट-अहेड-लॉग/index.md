---
title: राइट-अहेड लॉग
slug: राइट-अहेड-लॉग
category: distributed-systems
kind: pattern
summary: हर स्टेट बदलाव को लागू करने से पहले एक केवल-जोड़ने वाले log में टिकाऊ रूप से दर्ज करें, ताकि एक crash हुई प्रक्रिया log को फिर से चलाकर अपनी स्टेट फिर से बना सके।
aliases:
  - राइट-अहेड लॉग
  - पूर्व-लेखन लॉग
  - Write-Ahead Log
  - WAL
  - Commit Log
  - Redo Log
tags:
  - durability
  - storage
  - recovery
  - distributed-systems
related:
  - सेगमेंटेड-लॉग
  - लो-वॉटर-मार्क
  - हाई-वॉटर-मार्क
  - रेप्लिकेटेड-लॉग
  - इवेंट-सोर्सिंग
  - स्नैपशॉट
  - चेंज-डेटा-कैप्चर
  - लीडर-और-फ़ॉलोअर
---
# राइट-अहेड लॉग

## सारांश

एक write-ahead log (WAL) एक केवल-जोड़ने वाली फ़ाइल है जहाँ एक सर्वर हर वह बदलाव दर्ज करता है जो वह करना चाहता है, और उस रिकॉर्ड को स्थिर भंडारण पर बाध्य करता है, अपने मुख्य डेटा structures को छूने से पहले। अगर प्रक्रिया crash होती है, तो वह restart पर log पढ़ती है और बदलावों को फिर से चलाती है ताकि उसी स्टेट तक पहुँचे जिसका उसने कॉलरों से वादा किया था। लगभग हर डेटाबेस, message broker, और सहमति सिस्टम जिस पर आप निर्भर हैं, एक पर बना है।

## अन्य नाम

WAL, commit log (Apache Cassandra द्वारा, और ढीले रूप से Apache Kafka द्वारा उपयोग किया नाम), redo log (MySQL के InnoDB storage engine द्वारा उपयोग किया नाम), और journal (फ़ाइल सिस्टम में)।

## उद्देश्य

हर बदलाव पर जटिल डेटा structures को डिस्क पर लिखने की लागत चुकाए बिना [durability](https://en.wikipedia.org/wiki/Durability_(database_systems)) की गारंटी दें: एक सस्ते क्रमिक जोड़ को टिकाऊ बनाएँ, client को स्वीकृति दें, और महँगे structures को बाद में अपडेट करें, यह जानते हुए कि उन्हें हमेशा log से फिर से बनाया जा सकता है।

## समस्या

एक inventory सर्विस की कल्पना करें जो स्टॉक स्तर एक in-memory map में रखती है, क्योंकि आरक्षण तेज़ होने चाहिए। एक ग्राहक एक लोकप्रिय केतली की अंतिम तीन इकाइयाँ आरक्षित करता है। सर्विस map अपडेट करती है, “आरक्षित” उत्तर देती है, और एक सेकंड बाद मशीन की बिजली चली जाती है। restart पर map चला गया है। अगर सर्विस आवधिक रूप से map को डिस्क पर लिख रही होती, तो अब उसके पास 30 सेकंड पहले की एक कॉपी है, जो कहती है कि केतलियाँ अभी भी उपलब्ध हैं। आप उन्हें दो बार बेचेंगे।

स्पष्ट सुधार, हर बदलाव के बाद पूरा map (या एक B-tree पृष्ठ, या एक index) डिस्क पर लिखना, धीमा है और फिर भी असुरक्षित। डिस्क पर डेटा structures कई blocks तक फैले हैं, और एक बहु-block अपडेट के बीच एक crash एक फटा, आधा-पुराना, आधा-नया structure छोड़ता है जो parse भी न हो। बिखरे पृष्ठों पर यादृच्छिक writes भी क्रमिक writes से कहीं धीमे हैं, घूमती डिस्क और SSDs दोनों पर।

इसलिए आपको दो चीज़ें चाहिए जो विपरीत दिशाओं में खींचती हैं: हर स्वीकृत बदलाव को एक crash से बचना होगा, और मुख्य डेटा structure को आलस्य से और थोक में अपडेट होना होगा। write-ahead log उनका मेल कराता है।

## संदर्भ और प्रभावी कारक

- **स्वीकृत का मतलब टिकाऊ।** एक बार आप एक कॉलर को “पूरा” बता दें, तो एक crash उसे पूर्ववत नहीं करना चाहिए। इसके लिए reply से पहले एक सफल [fsync](https://en.wikipedia.org/wiki/Sync_(Unix)) (या एक समकक्ष flush) चाहिए।
- **क्रमिक writes सस्ते हैं; यादृच्छिक नहीं।** एक फ़ाइल के अंत में जोड़ना सबसे तेज़ टिकाऊ write है जो एक भंडारण उपकरण देता है।
- **crashes सबसे बुरे क्षण में होते हैं।** एक बिजली कटौती एक write को बीच में बाधित कर सकती है, एक फ़ाइल के अंत में एक आंशिक रिकॉर्ड छोड़ते हुए।
- **पुनर्प्राप्ति समय मायने रखता है।** हमेशा बढ़ने वाला log फिर से चलाने में हमेशा लेता है।
- **क्रम मायने रखता है।** “स्टॉक 10 सेट करो” से पहले “3 आरक्षित करो” फिर से चलाना उलटे से अलग उत्तर देता है। log को वह क्रम संरक्षित करना होगा जिसमें बदलाव स्वीकार किए गए।
- **throughput भी मायने रखता है।** प्रति request एक बार fsync कॉल करना आपको उपकरण के आधार पर कुछ सौ या कुछ हज़ार writes प्रति सेकंड पर सीमित कर सकता है।

## समाधान

स्टेट बदलने से पहले, बदलाव को एक log प्रविष्टि के रूप में serialize करें, उसे एक अकेली फ़ाइल के अंत में जोड़ें, और उस फ़ाइल को स्थिर भंडारण पर flush करें। केवल flush सफल होने के बाद आप बदलाव को in-memory स्टेट (या डिस्क पर के पृष्ठों) पर लागू करते हैं और उत्तर देते हैं। startup पर, शुरू से log पढ़ें, हर पूर्ण प्रविष्टि क्रम में लागू करें, और अंत पर कोई भी अपूर्ण प्रविष्टि फेंकें, क्योंकि उसे कभी स्वीकृत नहीं किया गया।

प्रतिभागी हैं:

- **Log प्रविष्टि**: एक बदलाव का एक स्व-निहित विवरण, एक एकदिश बढ़ते index (कभी log sequence number, या LSN कहलाता है) और एक checksum के साथ ताकि पुनर्प्राप्ति एक फटे write का पता लगा सके।
- **Log लेखक**: प्रविष्टियों को क्रम में जोड़ता है, उन्हें flush करता है, और indexes देता है। प्रति log ठीक एक लेखक, ताकि डिस्क पर क्रम स्वीकृति का क्रम हो।
- **State machine**: in-memory map, B-tree, या index जिसकी log रक्षा करता है। इसे प्रविष्टियों को निर्धारक रूप से लागू करना होगा: एक ही क्रम में एक ही प्रविष्टियाँ हमेशा एक ही स्टेट देती हैं।
- **पुनर्प्राप्ति पाठक**: restart पर, log scan करता है, checksums सत्यापित करता है, मान्य प्रविष्टियों को state machine में फिर से चलाता है, और भ्रष्ट अंत को काटता है।
- **Checkpoint**: state machine का एक आवधिक snapshot, उसमें शामिल अंतिम log index से टैग किया, ताकि पुनर्प्राप्ति समय की शुरुआत के बजाय snapshot से शुरू हो सके।

log सर्वर के हाल के इतिहास का सत्य का स्रोत है; डेटा structures log के प्रभाव का एक cache हैं। वह उलटाव पैटर्न का मूल है, और यह वही अंतर्दृष्टि है जो application स्तर पर [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/) को काम कराती है।

## संरचना

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Inventory server
    participant W as Write-ahead log
    participant D as Disk
    participant M as In-memory state
    C->>S: reserve(sku, 3)
    S->>S: validate against current state
    S->>W: append entry #42
    W->>D: write + fsync
    D-->>W: durable
    S->>M: apply entry #42
    S-->>C: reserved
    Note over S,D: After a crash: read log, verify checksums, replay entries 1..42 into M
```

सर्वर वर्तमान स्टेट के विरुद्ध request सत्यापित करता है, लेकिन अभी उस स्टेट को नहीं बदलता। यह प्रविष्टि जोड़ता है और flush की प्रतीक्षा करता है। केवल तब यह बदलाव लागू करता है और उत्तर देता है। अगर crash flush से पहले होता है, तो client को कभी उत्तर नहीं मिला और प्रविष्टि या तो अनुपस्थित है या फटी; पुनर्प्राप्ति उसे गिरा देती है। अगर crash flush के बाद होता है, तो पुनर्प्राप्ति प्रविष्टि फिर से चलाती है और स्टेट उससे मेल खाती है जो client को बताया गया।

## उदाहरण

नीचे का log हर प्रविष्टि को एक 4-byte लंबाई, एक 4-byte [cyclic redundancy check](https://en.wikipedia.org/wiki/Cyclic_redundancy_check) (CRC-32), और एक JSON payload के रूप में फ़्रेम करता है। पुनर्प्राप्ति पहले फ़्रेम पर रुकती है जो अपूर्ण है या अपने checksum में विफल है और फ़ाइल को वहीं काटती है। जोड़ एक promise श्रृंखला के ज़रिए क्रमबद्ध होते हैं ताकि index क्रम और फ़ाइल क्रम हमेशा मेल खाएँ।

```typescript
import { open, readFile, truncate, type FileHandle } from "node:fs/promises";

export type InventoryCommand =
  | { type: "set-stock"; sku: string; quantity: number }
  | { type: "reserve"; sku: string; orderId: string; quantity: number };

export interface LogEntry {
  index: number;
  command: InventoryCommand;
}

const HEADER_BYTES = 8;

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export class WriteAheadLog {
  private tail: Promise<unknown> = Promise.resolve();

  private constructor(private readonly handle: FileHandle, private nextIndex: number) {}

  /** Replays every valid entry through apply, drops a torn tail, and opens for appending. */
  static async open(path: string, apply: (entry: LogEntry) => void): Promise<WriteAheadLog> {
    let data: Buffer;
    try {
      data = await readFile(path);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      data = Buffer.alloc(0);
    }

    let offset = 0;
    let nextIndex = 1;
    while (offset + HEADER_BYTES <= data.length) {
      const length = data.readUInt32BE(offset);
      const checksum = data.readUInt32BE(offset + 4);
      const end = offset + HEADER_BYTES + length;
      if (end > data.length) break; // partial write at the tail
      const payload = data.subarray(offset + HEADER_BYTES, end);
      if (crc32(payload) !== checksum) break; // torn or corrupt entry
      const entry = JSON.parse(payload.toString("utf8")) as LogEntry;
      apply(entry);
      nextIndex = entry.index + 1;
      offset = end;
    }
    if (offset < data.length) await truncate(path, offset);

    const handle = await open(path, "a");
    return new WriteAheadLog(handle, nextIndex);
  }

  /** Resolves only after the entry is on stable storage. */
  append(command: InventoryCommand): Promise<LogEntry> {
    const result = this.tail.then(async () => {
      const entry: LogEntry = { index: this.nextIndex, command };
      const payload = Buffer.from(JSON.stringify(entry), "utf8");
      const header = Buffer.alloc(HEADER_BYTES);
      header.writeUInt32BE(payload.length, 0);
      header.writeUInt32BE(crc32(payload), 4);
      await this.handle.write(Buffer.concat([header, payload]));
      await this.handle.datasync();
      this.nextIndex++;
      return entry;
    });
    this.tail = result.catch(() => undefined);
    return result;
  }

  close(): Promise<void> {
    return this.handle.close();
  }
}
```

inventory भंडार स्टेट का मालिक है और कभी log से गुज़रे बिना उसे नहीं बदलता। ध्यान दें कि apply फ़ंक्शन पुनर्प्राप्ति और सामान्य संचालन दोनों के दौरान उपयोग होता है, जो गारंटी देता है कि फिर से चलाई स्टेट live स्टेट के बराबर है।

```typescript
export class InsufficientStockError extends Error {
  constructor(readonly sku: string, readonly available: number) {
    super("Only " + available + " units of " + sku + " available");
    this.name = "InsufficientStockError";
  }
}

export class InventoryStore {
  private readonly stock = new Map<string, number>();
  private readonly reservations = new Set<string>();
  private log!: WriteAheadLog;

  static async open(logPath: string): Promise<InventoryStore> {
    const store = new InventoryStore();
    store.log = await WriteAheadLog.open(logPath, (entry) => store.apply(entry.command));
    return store;
  }

  available(sku: string): number {
    return this.stock.get(sku) ?? 0;
  }

  async setStock(sku: string, quantity: number): Promise<void> {
    const entry = await this.log.append({ type: "set-stock", sku, quantity });
    this.apply(entry.command);
  }

  async reserve(sku: string, orderId: string, quantity: number): Promise<void> {
    if (this.reservations.has(orderId)) return; // already reserved: idempotent
    const available = this.available(sku);
    if (available < quantity) throw new InsufficientStockError(sku, available);
    const entry = await this.log.append({ type: "reserve", sku, orderId, quantity });
    this.apply(entry.command);
  }

  private apply(command: InventoryCommand): void {
    switch (command.type) {
      case "set-stock":
        this.stock.set(command.sku, command.quantity);
        break;
      case "reserve":
        this.stock.set(command.sku, this.available(command.sku) - command.quantity);
        this.reservations.add(command.orderId);
        break;
    }
  }

  close(): Promise<void> {
    return this.log.close();
  }
}

// Usage
const store = await InventoryStore.open("/var/lib/inventory/wal.log");
await store.setStock("KETTLE-01", 3);
await store.reserve("KETTLE-01", "order-9001", 3);
console.log(store.available("KETTLE-01")); // 0, and still 0 after a crash and restart
await store.close();
```

एक सूक्ष्म अंतराल है: `reserve` जोड़ पूरा होने से पहले सत्यापित करता है, इसलिए एक ही केतली के लिए दो समवर्ती आरक्षण दोनों सत्यापन पास कर सकते हैं। वास्तविक सिस्टम सभी commands को एक अकेली queue से चलाकर (देखें [सिंगुलर अपडेट क्यू](../सिंगुलर-अपडेट-क्यू/)) या `apply` के अंदर फिर से सत्यापित करके और एक अस्वीकृति प्रविष्टि दर्ज करके वह अंतराल बंद करते हैं।

## कब उपयोग करें

- आप स्टेट को memory में या जटिल डिस्क structures में रखते हैं और crash के बाद स्वीकृत बदलाव नहीं खोने चाहिए।
- आप एक storage engine, एक message broker, एक समन्वय सर्विस, या कोई भी सर्वर बनाते हैं जिसके clients “स्वीकृत का मतलब टिकाऊ” पर निर्भर हैं।
- आप nodes के बीच स्टेट की प्रतिकृति बनाते हैं: log [लीडर और फ़ॉलोअर](../लीडर-और-फ़ॉलोअर/) और [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/) में प्रतिकृति की इकाई बन जाता है।
- आप downstream उपभोक्ताओं को बदलावों की एक क्रमित stream देना चाहते हैं, जैसा [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) एक डेटाबेस का log पढ़कर करता है।
- writes बार-बार और छोटे हैं, और आप indexes या पृष्ठों को अपडेट करने के महँगे काम को batch करना चाहते हैं।

## कब उपयोग न करें

- आपकी स्टेट पहले से एक ट्रांज़ैक्शन देने वाले डेटाबेस में रहती है। डेटाबेस के पास एक WAL है; उसके ऊपर अपना जोड़ना केवल writes दोगुना करता है।
- डेटा एक फेंकने योग्य cache है जिसे आप सत्य के एक स्रोत से फिर से बना सकते हैं। जिस टिकाऊपन की आपको ज़रूरत नहीं वह latency है जिसके लिए आप बेकार चुकाते हैं।
- बदलाव दुर्लभ हैं और स्टेट छोटी है। एक नई फ़ाइल लिखना और उसे atomic रूप से पुरानी पर rename करना सरल है।
- आप वास्तव में domain तथ्यों का एक बिज़नेस-स्तर इतिहास चाहते हैं जिससे आप पूछताछ और projection करें। वह [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/) है: WAL एक निजी, निम्न-स्तर तंत्र है जो checkpoints के बाद काटा जाता है, जबकि एक event store एक स्थायी, सार्वजनिक रिकॉर्ड है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| स्वीकृत बदलाव crashes से बचते हैं | हर write एक flush की प्रतीक्षा करता है, जो latency जोड़ता है |
| क्रमिक जोड़ उपलब्ध सबसे तेज़ टिकाऊ write हैं | जब तक आप checkpoint और सफ़ाई न करें, log असीमित बढ़ता है |
| फटे writes पता लगाने योग्य और हानिरहित हैं | पुनर्प्राप्ति समय अंतिम checkpoint के बाद log की मात्रा के साथ बढ़ता है |
| मुख्य डेटा structures आलस्य से और थोक में अपडेट हो सकते हैं | हर बदलाव कम से कम दो बार लिखा जाता है (log और डेटा) |
| log प्रतिकृति और change-feed stream के रूप में दोगुना काम करता है | निर्धारक replay सीमित करता है कि आप स्टेट-बदलने वाला कोड कैसे लिखें |

केंद्रीय तनाव टिकाऊपन और latency के बीच है। हर जोड़ पर flush करना हर write को जितना संभव हो सुरक्षित और जितना उपकरण अनुमति दे उतना धीमा बनाता है। कम बार flush करना, या flush से पहले स्वीकृति देना, throughput बढ़ाता है लेकिन एक खिड़की खोलता है जिसमें स्वीकृत writes खो सकते हैं। अधिकांश production सिस्टम इसे group commit से हल करते हैं: कई समवर्ती जोड़ एक flush साझा करते हैं, इसलिए प्रति request latency लगभग एक flush पर रहती है जबकि throughput समवर्तिता के साथ scale करता है। स्पष्ट रूप से तय करें कि आपके कॉलर हानि की कौन सी खिड़की, अगर कोई, सह सकते हैं, और उसे दस्तावेज़ित करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **flush का मतलब flush।** Linux पर, append मोड में खोली केवल-जोड़ने वाली फ़ाइल के लिए `fdatasync` आमतौर पर पर्याप्त है, लेकिन पहली बार फ़ाइल बनाते समय directory प्रविष्टि को भी एक `fsync` चाहिए। कुछ डिस्क और virtual machines ऐसे flushes की स्वीकृति देते हैं जो उन्होंने नहीं किए; उस hardware पर टेस्ट करें जिस पर आप deploy करते हैं।
- **Group commit।** कुछ सौ माइक्रोसेकंड के लिए जोड़ एकत्र करें, उन्हें एक कॉल में लिखें, एक बार flush करें, फिर उनके सभी promises resolve करें। यह सबसे बड़ी अकेली throughput जीत है।
- **हर प्रविष्टि का checksum करें।** एक checksum के बिना आप एक फटे अंत को मान्य डेटा से अलग नहीं बता सकते, और कचरा फिर से चलाना उसे खोने से बुरा है।
- **checkpoint और सफ़ाई करें।** स्टेट के आवधिक snapshots लें, उनके कवर किए log index को दर्ज करें, और पुराना log डेटा हटाएँ। एक [सेगमेंटेड लॉग](../सेगमेंटेड-लॉग/) उपयोग करें ताकि सफ़ाई पूरी फ़ाइलें हटाए, और एक [लो-वॉटर मार्क](../लो-वॉटर-मार्क/) यह तय करने के लिए कि क्या हटाना सुरक्षित है। सूची की [स्नैपशॉट](../स्नैपशॉट/) प्रविष्टि event-sourced aggregates के लिए वही विचार कवर करती है।
- **Idempotent apply।** अगर एक प्रविष्टि लागू करने और यह दर्ज करने के बीच कि आपने उसे लागू किया एक crash हो सकता है, तो replay उसे दो बार लागू कर सकता है। प्रविष्टियों को idempotent बनाएँ या स्टेट के साथ अंतिम लागू index ट्रैक करें।
- **Redo बनाम undo।** उदाहरण एक redo log है: प्रविष्टियाँ नए मानों का वर्णन करती हैं। ARIES डिज़ाइन पर बने डेटाबेस undo जानकारी भी log करते हैं ताकि एक crash के बाद अप्रतिबद्ध ट्रांज़ैक्शन वापस लिए जा सकें।
- **crashes टेस्ट करें, केवल कोड नहीं।** एक loop में यादृच्छिक बिंदुओं पर प्रक्रिया मारें, restart करें, और पुनर्प्राप्त स्टेट की स्वीकृत ऑपरेशनों से तुलना करें। फटे-अंत प्रबंधन का अभ्यास करने के लिए log फ़ाइल को यादृच्छिक byte offsets पर काटें।

## ज्ञात उपयोग

- पोस्टग्रेएसक्यूएल डेटा पृष्ठों को संशोधित करने से पहले हर बदलाव अपने WAL में लिखता है, और वही WAL replicas को stream करता है।
- एसक्यूलाइट एक WAL journal मोड देता है जिसमें बदलाव एक अलग फ़ाइल में जोड़े जाते हैं और बाद में डेटाबेस में checkpoint किए जाते हैं।
- माईएसक्यूएल का InnoDB storage engine crash पुनर्प्राप्ति के लिए एक redo log उपयोग करता है।
- अपाचे कैसेंड्रा in-memory memtable अपडेट करने से पहले हर write को एक commit log में जोड़ता है।
- ईटीसीडी Raft log प्रविष्टियों को अपने key-value भंडार पर लागू करने से पहले एक write-ahead log में स्थायी करता है।
- अपाचे काफ़्का विचार को सबसे आगे ले जाता है: इसका partition log टिकाऊ रिकॉर्ड और उपभोक्ताओं द्वारा पढ़ा जाने वाला डेटा दोनों है।
- ext4 और NTFS जैसे journaling फ़ाइल सिस्टम metadata बदलावों को लागू करने से पहले एक journal में दर्ज करते हैं।

## संबंधित पैटर्न

- [सेगमेंटेड लॉग](../सेगमेंटेड-लॉग/): WAL को फ़ाइलों में विभाजित करता है ताकि पुराने हिस्से सस्ते में हटाए जा सकें।
- [लो-वॉटर मार्क](../लो-वॉटर-मार्क/): वह बिंदु चिह्नित करता है जिसके नीचे WAL प्रविष्टियों की अब ज़रूरत नहीं।
- [हाई-वॉटर मार्क](../हाई-वॉटर-मार्क/): वह बिंदु चिह्नित करता है जिस तक प्रतिकृत WAL प्रविष्टियाँ commit हैं।
- [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/): nodes के एक समूह में कॉपी किया और सहमति से सुसंगत रखा एक WAL।
- [लीडर और फ़ॉलोअर](../लीडर-और-फ़ॉलोअर/): leader का WAL वह stream है जिसे followers कॉपी करते हैं।
- [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/): application-स्तर का चचेरा भाई, जहाँ domain इवेंट का log सत्य का स्थायी स्रोत है।
- [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/): अन्य सिस्टम को बदलाव प्रकाशित करने के लिए एक डेटाबेस का WAL पढ़ता है।
- [स्नैपशॉट](../स्नैपशॉट/): वह checkpoint जो पुनर्प्राप्ति को अधिकांश log छोड़ने देता है।

## संदर्भ और आगे पढ़ने के लिए

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। अध्याय “Write-Ahead Log”। <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, “Write-Ahead Log”, martinfowler.com। <https://martinfowler.com/articles/patterns-of-distributed-systems/write-ahead-log.html>
- C. Mohan, Don Haderle, Bruce Lindsay, Hamid Pirahesh, और Peter Schwarz, “ARIES: A Transaction Recovery Method Supporting Fine-Granularity Locking and Partial Rollbacks Using Write-Ahead Logging”, *ACM Transactions on Database Systems* 17(1), 1992। <https://doi.org/10.1145/128765.128770>
- Jim Gray और Andreas Reuter, *Transaction Processing: Concepts and Techniques*, Morgan Kaufmann, 1993।
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, अध्याय 3 और 5। <https://dataintensive.net/>
- Jay Kreps, “The Log: What every software engineer should know about real-time data's unifying abstraction”, LinkedIn Engineering blog, 2013।
- PostgreSQL दस्तावेज़ीकरण, “Write-Ahead Logging (WAL)”। <https://www.postgresql.org/docs/current/wal-intro.html>
- SQLite दस्तावेज़ीकरण, “Write-Ahead Logging”। <https://www.sqlite.org/wal.html>
- Wikipedia, “Write-ahead logging”। <https://en.wikipedia.org/wiki/Write-ahead_logging>
