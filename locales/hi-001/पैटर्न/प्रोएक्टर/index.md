---
title: प्रोएक्टर
slug: प्रोएक्टर
category: concurrency
kind: pattern
summary: I/O ऑपरेशन asynchronously शुरू करें, operating system या runtime को उन्हें करने दें, और हर एक के पूरा होने पर परिणाम के साथ एक completion handler भेजें।
aliases:
  - प्रोएक्टर
  - पूर्णता-आधारित भेजना
  - Proactor
  - Completion-based dispatching
tags:
  - posa2
  - asynchronous-io
  - event-handling
  - networking
related:
  - रिएक्टर
  - एसिंक्रोनस-कम्प्लीशन-टोकन
  - एक्सेप्टर-कनेक्टर
  - इवेंट-लूप
  - एक्टिव-ऑब्जेक्ट
  - हाफ़-सिंक-हाफ़-एसिंक
  - लीडर-फ़ॉलोअर
  - फ़्यूचर-और-प्रॉमिस
---
# प्रोएक्टर

## सारांश

प्रोएक्टर एक इवेंट-चालित program को asynchronous ऑपरेशनों की *तत्परता* के बजाय उनकी *पूर्णता* के इर्द-गिर्द संरचित करता है। application एक read, write, accept, या connect शुरू करता है, एक buffer और एक completion handler सौंपता है, और आगे बढ़ता है। कुछ और (kernel, एक driver, या एक runtime thread pool) वास्तविक I/O करता है, पूरा होने पर एक पूर्णता इवेंट कतार में डालता है, और एक dispatcher परिणाम के साथ handler को कॉल करता है।

## अन्य नाम

पूर्णता-आधारित भेजना (Completion-based dispatching)। Windows जानने वाले लोग अक्सर I/O completion ports के नाम पर “IOCP मॉडल” कहते हैं, जो operating system में पैटर्न लागू करते हैं।

## उद्देश्य

तीन चिंताओं को अलग करके एक program को कम threads के साथ कई समवर्ती I/O ऑपरेशनों की सेवा करने दें: लंबे चलने वाले ऑपरेशन शुरू करना, उन्हें करना, और उनके परिणाम संसाधित करना। application कभी I/O पर नहीं रुकता, और उसे यह बताए जाने के बाद कि एक handle तैयार है, कभी I/O स्वयं नहीं करना पड़ता।

## समस्या

एक भुगतान कंपनी में एक रात के job की कल्पना करें जो क्षेत्रीय भागीदारों से invoice फ़ाइलें import करता है। हर क्षेत्र एक साझा volume पर एक बड़ी CSV फ़ाइल डालता है, और importer को हर पंक्ति parse करनी, राशियाँ जोड़नी, और विकृत पंक्तियों को चिह्नित करना होता है। कुछ फ़ाइलें कुछ kilobytes की हैं; यूरोपीय वाली एक धीमे नेटवर्क mount पर कई gigabytes की है।

पहला version हर फ़ाइल को synchronously पढ़ता है, एक के बाद एक। यह सरल और बेहद धीमा है: disk और नेटवर्क काम करते समय CPU निष्क्रिय रहता है, और एक धीमा mount हर दूसरे क्षेत्र को रोकता है। दूसरा version प्रति फ़ाइल एक thread शुरू करता है। यह मदद करता है, जब तक भागीदार बढ़ते नहीं, thread गिनती सैकड़ों तक चढ़ती है, और साझा योगों और त्रुटि सूचियों को ऐसे locks चाहिए जिन्हें किसी ने ठीक से टेस्ट नहीं किया।

एक [रिएक्टर](../रिएक्टर/) sockets के लिए सामान्य अगला चरण है: एक handle के *तैयार* होने तक प्रतीक्षा करें, फिर बिना रुके उससे पढ़ें। नियमित फ़ाइलें उस मॉडल में फ़िट नहीं होतीं। operating systems आमतौर पर एक नियमित फ़ाइल को हमेशा पठनीय रिपोर्ट करते हैं, इसलिए एक तत्परता जाँच आपको कुछ नहीं बताती और read फिर भी disk पर रुकता है। importer वास्तव में जो चाहता है वह कहना है “इस फ़ाइल के अगले 64 KiB को इस buffer में पढ़ें और पूरा होने पर मुझे बताएँ”, और फिर अभी आए टुकड़े को parse करने में लगना। वह [asynchronous I/O](https://en.wikipedia.org/wiki/Asynchronous_I/O) है, और प्रोएक्टर उसके ऊपर एक application बनाने की संरचना है।

## संदर्भ और प्रभावी कारक

- **I/O चलने के समय पर हावी है।** program अपना अधिकांश समय गणना करने के बजाय disks, नेटवर्कों, या devices पर प्रतीक्षा में बिताता है।
- **threads मुफ़्त नहीं हैं।** हर thread अपने stack के लिए memory, scheduler समय, और [context switch](https://en.wikipedia.org/wiki/Context_switch) ओवरहेड की लागत रखता है, और threads के बीच साझा स्थिति को locking चाहिए।
- **तत्परता हमेशा उपलब्ध या सार्थक नहीं है।** नियमित फ़ाइलें, कुछ devices, और कुछ प्लेटफ़ॉर्म पूर्णता सूचना देते हैं लेकिन कोई उपयोगी तत्परता सूचना नहीं।
- **प्लेटफ़ॉर्म पहले से काम कर सकता है।** Windows I/O completion ports, Linux io_uring, और runtime thread pools आपकी ओर से ऑपरेशन करके परिणाम रिपोर्ट कर सकते हैं।
- **application लॉजिक जहाँ हो सके क्रमिक रहना चाहिए।** parsing, सत्यापन, और हिसाब-किताब लिखना आसान है जब एक समय में केवल एक handler चलता है।
- **उलटा नियंत्रण पढ़ना कठिन है।** एक तार्किक task को completion handlers की एक श्रृंखला में बाँटना उसकी स्थिति बिखेरता है और त्रुटियों और रद्दीकरण को अटपटा बनाता है।

## समाधान

हर I/O-बद्ध task को एक *आरंभ* और एक *पूर्णता* में बाँटें। application एक asynchronous ऑपरेशन आरंभ करता है, ऑपरेशन को जो चाहिए वह सब (handle, buffer, offset) और एक completion handler देते हुए। एक asynchronous ऑपरेशन processor application thread से स्वतंत्र रूप से ऑपरेशन करता है। जब यह पूरा होता है, तो यह एक पूर्णता इवेंट (परिणाम, त्रुटि, स्थानांतरित bytes, और handler या उसकी पहचान करने वाला एक token) एक पूर्णता कतार पर रखता है। प्रोएक्टर उस कतार से इवेंट लेता है और हर एक को उसके handler पर भेजता है। handlers आमतौर पर लौटने से पहले अगला ऑपरेशन आरंभ करते हैं, जो pipeline को भरा रखता है।

प्रतिभागी हैं:

- **Handle**: वह फ़ाइल, socket, या device जिस पर ऑपरेशन काम करता है।
- **Asynchronous ऑपरेशन**: एक read, write, accept, या connect जो कॉलर को रोके बिना चलता है।
- **Asynchronous ऑपरेशन processor**: वह एजेंट जो ऑपरेशन करता है, आमतौर पर kernel या एक runtime thread pool।
- **Completion handler**: application कोड जो एक ऑपरेशन का परिणाम संसाधित करता है और अक्सर अगला शुरू करता है।
- **पूर्णता इवेंट कतार**: जहाँ पूरे हुए ऑपरेशन भेजे जाने की प्रतीक्षा करते हैं।
- **प्रोएक्टर** (पूर्णता dispatcher): वह लूप चलाता है जो पूर्णता इवेंट लेकर उनके handlers को कॉल करता है।
- **Initiator**: ऑपरेशन शुरू करने वाला application कोड। एक completion handler अक्सर एक initiator भी होता है।

एक रिएक्टर से मुख्य अंतर वह क्षण है जब application को नियंत्रण मिलता है। एक रिएक्टर आपको तब कॉल करता है जब आप बिना रुके I/O *कर सकते हैं*, और फिर आप उसे करते हैं। एक प्रोएक्टर आपको तब कॉल करता है जब I/O *हो चुका है*, और आप केवल परिणाम संसाधित करते हैं। एक JavaScript runtime में [इवेंट लूप](../इवेंट-लूप/) सामान्य भेजने का तंत्र है जिस पर कोई भी पैटर्न चल सकता है।

## संरचना

```mermaid
sequenceDiagram
    participant App as Initiator / Handler
    participant Proc as Async Operation Processor
    participant Q as Completion Queue
    participant P as Proactor
    App->>Proc: read(handle, buffer, offset, handler)
    Note over App: returns immediately
    Proc->>Proc: performs I/O in the background
    Proc->>Q: enqueue completion (bytes, error, handler)
    P->>Q: dequeue next completion
    P->>App: handler(result)
    App->>Proc: read(next offset, handler)
```

initiator एक ऑपरेशन शुरू करता है और तुरंत लौटता है। processor अपने समय पर काम करता है। जब परिणाम तैयार होता है तो वह पूर्णता कतार पर आता है, और प्रोएक्टर का लूप उसे उठाकर application के thread पर handler को कॉल करता है। handler परिणाम संसाधित करता है और आमतौर पर अगला ऑपरेशन शुरू करता है, इसलिए importer के पास हमेशा प्रति फ़ाइल एक read प्रगति में होता है जबकि वह पहले से मौजूद टुकड़ा parse करता है।

## उदाहरण

Node.js file system कॉलों के लिए पहले से एक प्रोएक्टर की तरह व्यवहार करता है: `fs.read` काम [libuv](https://en.wikipedia.org/wiki/Libuv) thread pool को सौंपता है और read पूरा होने पर आपके callback को कॉल करता है। नीचे का उदाहरण भूमिकाओं को स्पष्ट बनाता है, अपनी पूर्णता कतार और dispatcher के साथ, ताकि आप हर प्रतिभागी देख सकें और एक बिंदु पर instrumentation या क्रम नियम जोड़ सकें। domain समस्या से invoice importer है।

```typescript
import { open, read, close } from "node:fs";

type OperationResult<T> = { ok: true; value: T } | { ok: false; error: Error };
type CompletionHandler<T> = (result: OperationResult<T>) => void;

// The completion dispatcher: one loop, one handler at a time.
export class Proactor {
  private readonly completions: Array<() => void> = [];
  private outstanding = 0;
  private wake: (() => void) | null = null;

  operationStarted(): void {
    this.outstanding++;
  }

  // Called by the asynchronous operation processor when an operation finishes.
  complete<T>(handler: CompletionHandler<T>, result: OperationResult<T>): void {
    this.outstanding--;
    this.completions.push(() => handler(result));
    this.wake?.();
    this.wake = null;
  }

  async run(): Promise<void> {
    while (this.outstanding > 0 || this.completions.length > 0) {
      const dispatch = this.completions.shift();
      if (!dispatch) {
        await new Promise<void>((resolve) => (this.wake = resolve));
        continue;
      }
      try {
        dispatch();
      } catch (error) {
        console.error("completion handler failed", error);
      }
    }
  }
}

export interface ReadCompletion {
  bytesRead: number;
  buffer: Buffer;
}

// Wraps the handle; every method initiates an operation and returns immediately.
export class AsyncFile {
  private constructor(private readonly fd: number, private readonly proactor: Proactor) {}

  static open(path: string, proactor: Proactor, handler: CompletionHandler<AsyncFile>): void {
    proactor.operationStarted();
    open(path, "r", (error, fd) =>
      proactor.complete(handler, error ? { ok: false, error } : { ok: true, value: new AsyncFile(fd, proactor) }),
    );
  }

  read(buffer: Buffer, position: number, handler: CompletionHandler<ReadCompletion>): void {
    this.proactor.operationStarted();
    read(this.fd, buffer, 0, buffer.length, position, (error, bytesRead) =>
      this.proactor.complete(handler, error ? { ok: false, error } : { ok: true, value: { bytesRead, buffer } }),
    );
  }

  close(handler: CompletionHandler<void>): void {
    this.proactor.operationStarted();
    close(this.fd, (error) => this.proactor.complete(handler, error ? { ok: false, error } : { ok: true, value: undefined }));
  }
}
```

importer completion handlers का एक समूह है जो एक object की स्थिति साझा करते हैं। हर handler एक परिणाम संसाधित करता है और अगला चरण आरंभ करता है:

```typescript
export interface ImportSummary {
  path: string;
  invoices: number;
  totalCents: number;
  rejectedLines: number[];
  error?: string;
}

export class InvoiceFileImport {
  private file: AsyncFile | null = null;
  private position = 0;
  private lineNumber = 0;
  private carry = "";
  private readonly decoder = new TextDecoder("utf-8");
  private readonly buffer = Buffer.alloc(64 * 1024);
  private readonly summary: ImportSummary;

  constructor(
    path: string,
    private readonly proactor: Proactor,
    private readonly onDone: (summary: ImportSummary) => void,
  ) {
    this.summary = { path, invoices: 0, totalCents: 0, rejectedLines: [] };
  }

  start(): void {
    AsyncFile.open(this.summary.path, this.proactor, this.opened);
  }

  private readonly opened: CompletionHandler<AsyncFile> = (result) => {
    if (!result.ok) return this.finish(result.error);
    this.file = result.value;
    this.file.read(this.buffer, this.position, this.chunkRead);
  };

  private readonly chunkRead: CompletionHandler<ReadCompletion> = (result) => {
    if (!result.ok) return this.finish(result.error);
    const { bytesRead, buffer } = result.value;
    if (bytesRead === 0) {
      this.consume(this.decoder.decode() + "\n"); // flush the last partial line
      return this.finish();
    }
    this.position += bytesRead;
    // Decode before the next read reuses the buffer.
    this.consume(this.decoder.decode(buffer.subarray(0, bytesRead), { stream: true }));
    this.file?.read(this.buffer, this.position, this.chunkRead);
  };

  private consume(text: string): void {
    const lines = (this.carry + text).split("\n");
    this.carry = lines.pop() ?? "";
    for (const line of lines) {
      this.lineNumber++;
      if (this.lineNumber === 1 || line.trim() === "") continue; // header or blank
      const [invoiceId, customerId, amount] = line.split(",");
      const cents = Number(amount);
      if (!invoiceId || !customerId || !Number.isInteger(cents)) {
        this.summary.rejectedLines.push(this.lineNumber);
        continue;
      }
      this.summary.invoices++;
      this.summary.totalCents += cents;
    }
  }

  private finish(error?: Error): void {
    if (error) this.summary.error = error.message;
    const report = () => this.onDone(this.summary);
    if (this.file) this.file.close(report);
    else report();
  }
}
```

उपयोग प्रति क्षेत्रीय फ़ाइल एक import शुरू करता है और फिर हर ऑपरेशन पूरा होने तक dispatcher चलाता है:

```typescript
const proactor = new Proactor();
const files = ["inbox/invoices-eu.csv", "inbox/invoices-us.csv", "inbox/invoices-apac.csv"];

for (const path of files) {
  new InvoiceFileImport(path, proactor, (summary) => {
    const status = summary.error ? `failed: ${summary.error}` : "ok";
    console.log(`${summary.path}: ${summary.invoices} invoices, ${summary.totalCents} cents, ${status}`);
  }).start();
}

await proactor.run();
```

तीन क्षेत्रीय फ़ाइलें समवर्ती रूप से पढ़ी जाती हैं, disk और नेटवर्क समानांतर में अपना काम करते हैं, और फिर भी parsing कोड की हर पंक्ति एक thread पर, एक समय में एक handler, बिना locks के चलती है। छोटी फ़ाइल पहले पूरी होती है; बड़ी वाली पूरी होने तक एक अकेला 64 KiB read प्रगति में रखती है। यह भी ध्यान दें कि handler अगला read शुरू करने से पहले buffer को decode करता है। जब एक ऑपरेशन प्रगति में है, तो उसका buffer ऑपरेशन processor का है, और उसे छूना एक data race है।

## कब उपयोग करें

- program I/O-बद्ध है और उसे threads की एक छोटी, निश्चित संख्या के साथ कई समवर्ती ऑपरेशन (फ़ाइलें, sockets, devices) संभालने हैं।
- प्लेटफ़ॉर्म कुशल पूर्णता-आधारित I/O देता है, जैसे Windows I/O completion ports, Linux io_uring, या एक runtime जो एक पृष्ठभूमि pool पर I/O करता है।
- आपको नियमित फ़ाइलों तक asynchronous पहुँच चाहिए, जहाँ तत्परता सूचना सार्थक नहीं।
- आप चाहते हैं कि application का अपना लॉजिक single-threaded, या एक छोटे pool पर चले, जबकि I/O समानांतर में आगे बढ़े।
- आप एक portable networking framework बना रहे हैं जिसे हर operating system पर सबसे तेज़ native तंत्र उपयोग करना चाहिए।

## कब उपयोग न करें

- कार्यभार CPU-बद्ध है। asynchronous I/O गणना को तेज़ नहीं बनाता; इसके बजाय एक [थ्रेड पूल](../थ्रेड-पूल/) या [फ़ोर्क-जॉइन](../फ़ोर्क-जॉइन/) उपयोग करें।
- कुछ threads के साथ सीधे blocking कोड द्वारा सेवा किए गए मुट्ठी भर connections या फ़ाइलें पर्याप्त तेज़ हैं। blocking version पढ़ना और debug करना बहुत आसान है।
- प्लेटफ़ॉर्म केवल उन handles के लिए तत्परता सूचना देता है जिनकी आपको परवाह है और पूर्णता की नकल बिना लाभ की एक परत जोड़ेगी। वहाँ एक [रिएक्टर](../रिएक्टर/) सरल है।
- आपकी भाषा पहले से आपको एक पूर्णता-आधारित runtime पर `async`/`await` देती है। अपना dispatcher लिखने के बजाय runtime पर बनाएँ; पैटर्न एक मानसिक मॉडल के रूप में अभी भी उपयोगी है।
- ऑपरेशन कड़ाई से क्रमबद्ध और कसकर युग्मित होने चाहिए। उन्हें completion handlers से जोड़ना क्रमिक कोड की तुलना में कम देता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कम threads के साथ उच्च समवर्तिता, इसलिए कम memory और कम context switches | नियंत्रण प्रवाह उलटा और handlers में बँटा है, जिसे पढ़ना और debug करना कठिन है |
| application लॉजिक single-threaded और lock-मुक्त चल सकता है | buffers और handlers को ऑपरेशन पूरा होने तक जीवित और अछूते रहना होगा |
| नियमित फ़ाइलों और devices के लिए काम करता है जहाँ तत्परता अर्थहीन है | रद्दीकरण और timeouts अटपटे हैं: एक प्रगति में ऑपरेशन आपके हार मानने के बाद पूरा हो सकता है |
| समवर्तिता तंत्र को application कोड से अलग करता है | operating system समर्थन भिन्न होता है, और तत्परता APIs के ऊपर नकल प्रदर्शन की लागत है |
| एक dispatcher metrics, क्रम, और प्राथमिकताओं के लिए एक स्वाभाविक बिंदु है | एक धीमा handler उसके पीछे हर दूसरी पूर्णता में देरी करता है |

केंद्रीय तनाव throughput और समझने योग्यता के बीच है। प्रोएक्टर कभी प्रतीक्षा न करके hardware से अधिकतम निचोड़ता है, लेकिन एक सीधी-रेखा प्रक्रिया को callbacks में फैली एक state machine में बदलकर क़ीमत चुकाता है। अधिकांश आधुनिक कोड इसे प्रोएक्टर को stack के नीचे रखकर और ऊपर की ओर [फ़्यूचर और प्रॉमिस](../फ़्यूचर-और-प्रॉमिस/) या `async`/`await` के रूप में प्रस्तुत करके हल करता है, जो क्रमिक-दिखने वाला कोड बहाल करता है जबकि runtime अभी भी पूर्णताएँ भेजता है। स्पष्ट completion handlers केवल वहाँ लिखें जहाँ आपको नियंत्रण चाहिए: frameworks, drivers, और hot पथों में।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **buffers का सावधानी से स्वामित्व रखें।** एक asynchronous ऑपरेशन को दिए गए buffer को पूर्णता आने तक पढ़ा, लिखा, मुक्त, या पुनः उपयोग नहीं किया जाना चाहिए। प्रति ऑपरेशन आवंटित करें, या एक को तभी पुनः उपयोग करें जब उसका completion handler उससे निपट चुका हो, जैसा उदाहरण करता है।
- **पूर्णताओं को सस्ते में पहचानें।** पूर्णता इवेंट को सही handler और स्थिति तक वापस ले जाना होगा। [एसिंक्रोनस कम्प्लीशन टोकन](../एसिंक्रोनस-कम्प्लीशन-टोकन/) पैटर्न बताता है कैसे: initiator एक अपारदर्शी मान देता है जिसे processor अछूता लौटाता है।
- **handlers को छोटा रखें।** dispatcher एक समय में एक handler चलाता है। भारी गणना को एक worker pool पर ले जाएँ, और उसका परिणाम एक और पूर्णता के रूप में वापस भेजें। [हाफ़-सिंक/हाफ़-एसिंक](../हाफ़-सिंक-हाफ़-एसिंक/) उस विभाजन का वर्णन करता है।
- **threading मॉडल तय करें।** dispatcher चलाने वाला एक thread आपको lock-मुक्त handlers देता है। एक ही completion port से कतार से निकालने वाले कई threads multicore मशीनों पर बेहतर scale करते हैं, लेकिन तब handlers को समकालन चाहिए, और [लीडर/फ़ॉलोअर](../लीडर-फ़ॉलोअर/) प्रासंगिक होता है।
- **रद्दीकरण की योजना बनाएँ।** एक रद्द ऑपरेशन अभी भी पूरा हो सकता है, एक त्रुटि या डेटा के साथ। handlers को अपने स्वामी के हार मानने के बाद आने से निपटना होगा।
- **नकल सामान्य है।** libuv और Boost.Asio जैसी libraries हर जगह एक प्रोएक्टर-शैली interface प्रस्तुत करती हैं, Windows पर completion ports और दूसरे सिस्टमों पर नीचे तत्परता APIs और आंतरिक काम उपयोग करते हुए।
- **एक नक़ली processor के साथ टेस्ट करें।** अगर ऑपरेशन processor एक interface है, तो tests किसी भी क्रम में ऑपरेशन पूरे कर सकते हैं, क्रम से बाहर और त्रुटियों सहित, वास्तविक disk को छुए बिना।

## ज्ञात उपयोग

- विंडोज़ I/O completion ports: kernel asynchronous ऑपरेशन processor है और completion port वह कतार है जिससे threads निकालते हैं।
- लिनक्स io_uring: applications एक submission ring को ऑपरेशन सौंपते हैं और एक completion ring से परिणाम काटते हैं।
- बूस्ट.एसियो और एसीई framework का `ACE_Proactor` प्लेटफ़ॉर्मों में C++ programs को पैटर्न प्रस्तुत करते हैं।
- जावा के NIO.2 `AsynchronousSocketChannel` और `AsynchronousFileChannel` एक `CompletionHandler` लेते हैं जिसे एक ऑपरेशन पूरा होने पर कॉल किया जाता है।
- लिबयूवी, Node.js के नीचे की library, file system ऑपरेशनों को एक thread pool पर चलाती है और पूर्णताएँ event loop को रिपोर्ट करती है; Windows पर यह sockets के लिए भी completion ports उपयोग करती है।

## संबंधित पैटर्न

- [रिएक्टर](../रिएक्टर/): तत्परता-आधारित सहोदर; यह आपको बताता है कि आप कब I/O कर सकते हैं, जबकि प्रोएक्टर बताता है कि I/O कब हो चुका है।
- [एसिंक्रोनस कम्प्लीशन टोकन](../एसिंक्रोनस-कम्प्लीशन-टोकन/): एक पूर्णता सही handler और स्थिति तक कैसे वापस पहुँचती है।
- [एक्सेप्टर-कनेक्टर](../एक्सेप्टर-कनेक्टर/): connections स्थापित करता है और सर्विस handlers बनाता है, अक्सर एक प्रोएक्टर के ऊपर।
- [इवेंट लूप](../इवेंट-लूप/): सामान्य भेजने का लूप जिसका एक प्रोएक्टर का पूर्णता dispatcher एक उदाहरण है।
- [एक्टिव ऑब्जेक्ट](../एक्टिव-ऑब्जेक्ट/): भी invocation को निष्पादन से अलग करता है, लेकिन I/O के बजाय एक समर्पित thread पर मनमानी method कॉलों के लिए।
- [हाफ़-सिंक/हाफ़-एसिंक](../हाफ़-सिंक-हाफ़-एसिंक/): एक प्रोएक्टर जैसी asynchronous I/O परत को synchronous worker threads के साथ जोड़ता है।
- [लीडर/फ़ॉलोअर](../लीडर-फ़ॉलोअर/): कई threads को एक पूर्णता स्रोत कुशलता से साझा करने देने का एक तरीक़ा।
- [फ़्यूचर और प्रॉमिस](../फ़्यूचर-और-प्रॉमिस/): उच्च-स्तरीय abstraction जिसे अधिकांश भाषाएँ completion handlers के ऊपर रखती हैं।

## संदर्भ और आगे पढ़ने के लिए

- Douglas C. Schmidt, Michael Stal, Hans Rohnert, और Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000। Proactor के लिए मानक catalog प्रविष्टि। <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Irfan Pyarali, Tim Harrison, Douglas C. Schmidt, और Thomas D. Jordan, “Proactor: An Object Behavioral Pattern for Demultiplexing and Dispatching Handlers for Asynchronous Events”, चौथा Pattern Languages of Programming सम्मेलन (PLoP), 1997। <https://www.dre.vanderbilt.edu/~schmidt/PDF/proactor.pdf>
- Microsoft, “I/O Completion Ports”, Win32 दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/windows/win32/fileio/i-o-completion-ports>
- Linux man-pages, “io_uring(7)”। <https://man7.org/linux/man-pages/man7/io_uring.7.html>
- libuv दस्तावेज़ीकरण, “Design overview”। <https://docs.libuv.org/en/v1.x/design.html>
- Boost.Asio दस्तावेज़ीकरण, “The Proactor Design Pattern: Concurrency Without Threads”। <https://www.boost.org/doc/libs/release/doc/html/boost_asio/overview/core/async.html>
- Oracle, Java SE API, “CompletionHandler”। <https://docs.oracle.com/javase/8/docs/api/java/nio/channels/CompletionHandler.html>
- Wikipedia, “Proactor pattern”। <https://en.wikipedia.org/wiki/Proactor_pattern>
