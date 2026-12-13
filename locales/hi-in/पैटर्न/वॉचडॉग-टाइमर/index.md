---
title: वॉचडॉग टाइमर
slug: वॉचडॉग-टाइमर
category: resilience
kind: pattern
summary: एक उलटी गिनती चलाएँ जिसे एक स्वस्थ component को नियमित रूप से reset करना होगा; अगर उलटी गिनती कभी शून्य तक पहुँचती है, तो मान लें कि component अटका है और उसे restart करने जैसी सुधारात्मक कार्रवाई करें।
aliases:
  - वॉचडॉग टाइमर
  - निगरानी टाइमर
  - प्रहरी टाइमर
  - Watchdog Timer
  - Watchdog
  - Computer Operating Properly Timer
  - Dead Man's Switch
tags:
  - fault-tolerance
  - embedded-systems
  - liveness
  - self-healing
related:
  - सुपरवाइज़र-ट्री
  - हार्टबीट
  - टाइमआउट
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
  - लेट-इट-क्रैश
  - फ़ेल-फ़ास्ट
  - स्टेडी-स्टेट
---
# वॉचडॉग टाइमर

## सारांश

एक वॉचडॉग टाइमर एक उलटी गिनती है जिसे वह component जिसकी यह रक्षा करता है इस प्रमाण के रूप में reset करता रहना चाहिए (“kick” या “pet” करना) कि वह अभी भी प्रगति कर रहा है। अगर component अटकता है, deadlock होता है, या एक loop में घूमता है, तो kicks रुकते हैं, timer समाप्त होता है, और वॉचडॉग एक निश्चित सुधारात्मक कार्रवाई करता है, आमतौर पर एक restart। यह उन विफलताओं को पकड़ता है जो कभी एक त्रुटि पैदा नहीं करतीं: वे जहाँ सब कुछ बस रुक जाता है।

## अन्य नाम

वॉचडॉग (watchdog); कुछ microcontrollers पर COP (computer operating properly) timer; मृत व्यक्ति का स्विच (dead man's switch), उस रेलवे नियंत्रण के सादृश्य से जो चालक के छोड़ने पर एक ट्रेन रोकता है।

## उद्देश्य

पहचानें कि एक component ने प्रगति करना बंद कर दिया है, उस component पर अपनी विफलता नोटिस करने के लिए भरोसा किए बिना, और उसे स्वचालित रूप से एक ज्ञात स्थिति में वापस लाएँ।

## समस्या

एक गोदाम एकीकरण एक Node.js worker चलाता है जो एक डेटाबेस से भुगतान हुए ऑर्डर खींचता है और उन्हें batches में एक तृतीय-पक्ष गोदाम सिस्टम पर export करता है। यह हफ़्तों तक काम करता है। फिर एक शनिवार गोदाम API एक TCP connection स्वीकार करता है और कभी उत्तर नहीं देता, और उपयोग में HTTP client का कोई read timeout नहीं। worker का `await` कभी resolve नहीं होता। कोई exception नहीं, कोई crash नहीं, कोई log पंक्ति नहीं। प्रक्रिया चालू है, उसकी memory सपाट है, उसका CPU निष्क्रिय है, और crash हुई प्रक्रियाओं को restart करने वाला एक process manager कुछ ग़लत नहीं देखता। ऑर्डर ship होना बंद होते हैं जब तक सोमवार को एक ग्राहक शिकायत न करे।

यही आकार हर जगह दिखता है। एक [embedded system](https://en.wikipedia.org/wiki/Embedded_system) firmware loop दो interrupts के बीच एक [deadlock](https://en.wikipedia.org/wiki/Deadlock) से टकराता है। एक उपभोक्ता एक मरे thread द्वारा पकड़े lock पर रुकता है। एक विकृत record पर एक कसा loop कभी समाप्त नहीं होता। हर मामले में, component अपनी विफलता रिपोर्ट नहीं कर सकता, क्योंकि रिपोर्ट करने के लिए ठीक वही प्रगति चाहिए जो उसने खो दी है। अटके कोड पथ के बाहर किसी चीज़ को चुप्पी नोटिस करनी होगी।

## संदर्भ और प्रभावी कारक

- **अटकाव चुप होते हैं।** crashes exit codes और stack traces पैदा करते हैं; अटकाव कुछ नहीं पैदा करते। निकास-आधारित पर्यवेक्षण उन्हें नहीं देख सकता।
- **एक अटका component स्वयं का निदान नहीं कर सकता।** अटके कोड के उसी thread, loop, या lock पर चलने वाली कोई भी जाँच भी अटकी है।
- **पुनर्प्राप्ति बिना शर्त होनी चाहिए।** अगर सिस्टम एक अज्ञात स्थिति में है, तो सबसे सुरक्षित कार्रवाई आमतौर पर एक ज्ञात स्थिति में reset है, एक चतुर सुधार नहीं।
- **timeouts हर जगह नहीं होते।** आपको हर remote कॉल पर एक [टाइमआउट](../टाइमआउट/) रखना चाहिए, लेकिन आप एक चूकेंगे, और एक library दूसरा छिपाएगी। वॉचडॉग सुरक्षा जाल के नीचे का सुरक्षा जाल है।
- **झूठी समाप्तियाँ महँगी हैं।** एक स्वस्थ component को restart करना जो केवल धीमा था काम फेंक देता है और अपने outages पैदा कर सकता है।
- **वॉचडॉग को उससे अधिक विश्वसनीय होना चाहिए जिस पर वह नज़र रखता है।** जटिल लॉजिक वाला एक वॉचडॉग एक और चीज़ है जो विफल हो सकती है।

## समाधान

संरक्षित कोड पथ के बाहर एक timer रखें, उसे component के सामान्य चक्र से आराम से लंबा एक timeout दें, और component से हर बार वास्तविक काम की एक इकाई पूरी करने पर उसे reset करवाएँ। जब timer समाप्त हो, तो एक पूर्वनिर्धारित, सरल कार्रवाई करें।

प्रतिभागी हैं:

- **निगरानी में component**: संरक्षित किया जा रहा loop, thread, प्रक्रिया, या device।
- **Kick (या heartbeat)**: timer reset करने के लिए component द्वारा भेजा संकेत। महत्वपूर्ण डिज़ाइन नियम यह है कि kick *प्रगति* का प्रमाण होना चाहिए। एक batch पूरा होने के बाद kick करें, एक स्वतंत्र पृष्ठभूमि timer से नहीं, जो मुख्य loop के deadlocked होने पर भी ख़ुशी से kick करता रहेगा।
- **वॉचडॉग**: उलटी गिनती और उसका timeout। यह कहीं ऐसे चलता है जहाँ component की विफलता नहीं पहुँच सकती: एक अलग hardware circuit, एक parent प्रक्रिया, init सिस्टम, या एक orchestrator।
- **समाप्ति कार्रवाई**: timeout पर क्या होता है। hardware में यह एक processor reset है। software में यह आमतौर पर प्रक्रिया को मारना और restart करना है, कभी-कभी core dump या thread dump जैसे निदान पकड़ने के बाद।

पैटर्न जानबूझकर मूर्ख है। यह नहीं पूछता कि component *क्यों* रुका। यह केवल जानता है कि वह रुका, और कि एक restart एक ज्ञात स्थिति में वापसी का सबसे सस्ता रास्ता है, जो [लेट इट क्रैश](../लेट-इट-क्रैश/) के पीछे का वही तर्क है।

इसकी तुलना इसके पड़ोसियों से करें। एक [टाइमआउट](../टाइमआउट/) एक ऑपरेशन को अंदर से सीमित करता है। एक [हार्टबीट](../हार्टबीट/) एक वितरित सिस्टम में साथियों को पहचानने देता है कि एक node चला गया है, ताकि वे उसके चारों ओर route कर सकें। एक वॉचडॉग अपने स्वामित्व वाले component में प्रगति की कमी पहचानता है और उस component को reset करता है। एक [सुपरवाइज़र ट्री](../सुपरवाइज़र-ट्री/) बाहर निकलने वाले components restart करता है; एक वॉचडॉग एक अटकाव को एक निकास में बदलता है ताकि supervisor कार्य कर सके।

## संरचना

```mermaid
sequenceDiagram
    participant W as Watched component
    participant D as Watchdog
    participant A as Expiry action
    W->>D: kick (batch done)
    Note over D: countdown reset to 30 s
    W->>D: kick (batch done)
    Note over D: countdown reset to 30 s
    Note over W: hangs on a call with no timeout
    Note over D: 30 s pass with no kick
    D->>A: expire
    A->>W: kill and restart
    W->>D: kick (first batch after restart)
```

component वास्तविक काम की हर इकाई के बाद kick करता है। जब तक यह स्वस्थ है, उलटी गिनती कभी शून्य तक नहीं पहुँचती। जब यह अटकता है, तो kicks रुकते हैं, और timeout के बाद वॉचडॉग समाप्ति कार्रवाई बुलाता है, जो component को शुरुआत से restart करती है। वॉचडॉग को component का लॉजिक बिल्कुल समझने की ज़रूरत नहीं।

## उदाहरण

वॉचडॉग को उस event loop के बाहर रहना होगा जिसकी वह रक्षा करता है: एक अवरुद्ध Node.js event loop पर एक timer कभी fire नहीं होता, और एक अटके promise की केवल प्रतीक्षा कर रहे event loop पर एक timer को कुछ उपयोगी करने के लिए अटके कोड के सहयोग की ज़रूरत होगी। यहाँ parent प्रक्रिया वॉचडॉग है, और exporter एक forked child के रूप में चलता है जो हर पूरे batch के बाद IPC channel पर एक kick भेजता है।

```typescript
import { fork } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

export interface WatchdogOptions {
  name: string;
  timeoutMs: number;
  onExpire: (silentForMs: number) => void;
  now?: () => number;
}

export class WatchdogTimer {
  private timer: NodeJS.Timeout | undefined;
  private lastKickAt = 0;
  private readonly now: () => number;

  constructor(private readonly options: WatchdogOptions) {
    this.now = options.now ?? Date.now;
  }

  start(): void {
    this.kick();
  }

  kick(): void {
    this.lastKickAt = this.now();
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.expire(), this.options.timeoutMs);
  }

  stop(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  private expire(): void {
    this.timer = undefined;
    this.options.onExpire(this.now() - this.lastKickAt);
  }
}

interface KickMessage {
  type: "kick";
  exported: number;
}

function isKick(message: unknown): message is KickMessage {
  return typeof message === "object" && message !== null && (message as { type?: unknown }).type === "kick";
}
```

parent worker को fork करता है, child के चलने पर वॉचडॉग सशस्त्र करता है, और वॉचडॉग के समाप्त होने पर child को `SIGKILL` से मारता है। एक अटकी प्रक्रिया `SIGTERM` अनदेखा कर सकती है, इसलिए समाप्ति कार्रवाई विनम्रता से नहीं पूछती। निकास handler बढ़ते विलंब के साथ worker को restart करता है और बार-बार समाप्तियों के बाद हार मानता है, ताकि एक स्थायी रूप से टूटी निर्भरता एक अंतहीन restart loop के बजाय एक alert पैदा करे।

```typescript
const WORKER = new URL("./order-export-worker.js", import.meta.url);
const MAX_EXPIRIES_PER_HOUR = 5;
const expiries: number[] = [];

function runExporter(restartDelayMs = 1_000): void {
  const child = fork(WORKER);
  let expired = false;

  const watchdog = new WatchdogTimer({
    name: "order-exporter",
    timeoutMs: 30_000, // normal batch takes 1 to 5 s
    onExpire: (silentForMs) => {
      expired = true;
      console.error(`order-exporter silent for ${silentForMs} ms; killing pid ${child.pid}`);
      child.kill("SIGKILL");
    },
  });

  child.once("spawn", () => watchdog.start());
  child.on("message", (message: unknown) => {
    if (isKick(message)) watchdog.kick();
  });

  child.once("exit", async (code, signal) => {
    watchdog.stop();
    const now = Date.now();
    if (expired) expiries.push(now);
    while (expiries.length > 0 && now - expiries[0]! > 3_600_000) expiries.shift();

    if (expiries.length >= MAX_EXPIRIES_PER_HOUR) {
      console.error("order-exporter keeps hanging; giving up and exiting for the platform to handle");
      process.exit(1);
    }
    console.warn(`order-exporter exited (code ${code}, signal ${signal}); restarting in ${restartDelayMs} ms`);
    await sleep(restartDelayMs);
    runExporter(Math.min(restartDelayMs * 2, 60_000));
  });
}

runExporter();
```

worker केवल तब kick करता है जब एक batch टिकाऊ रूप से export हो चुका हो। एक निष्क्रिय poll जिसे कुछ नहीं मिला भी प्रगति गिना जाता है, क्योंकि loop ने एक पूरा चक्र पूरा किया।

```typescript
interface PaidOrder {
  id: string;
  sku: string;
  quantity: number;
}

declare function claimNextBatch(limit: number): Promise<PaidOrder[]>;
declare function exportToWarehouse(orders: PaidOrder[]): Promise<void>;
declare function markExported(orderIds: string[]): Promise<void>;

async function exporterMain(): Promise<never> {
  for (;;) {
    const batch = await claimNextBatch(100);
    if (batch.length > 0) {
      await exportToWarehouse(batch);
      await markExported(batch.map((order) => order.id));
    }
    // Kick only after a full cycle of real work.
    process.send?.({ type: "kick", exported: batch.length } satisfies KickMessage);
    if (batch.length === 0) await sleep(2_000);
  }
}
```

अगर `exportToWarehouse` हमेशा के लिए अटकता है, तो कोई kick नहीं आता, और 30 सेकंड बाद parent child को मारता है और एक ताज़ा शुरू करता है। अगर यह throw करता है, तो child crash होता है, और वही निकास handler उसे restart करता है। एक तंत्र दोनों विफलता मोड ढकता है।

## कब उपयोग करें

- एक component बिना crash हुए अटक सकता है: अवरुद्ध I/O, locks, तृतीय-पक्ष libraries, firmware loops, लंबे चलने वाले उपभोक्ता।
- component को restart करना उसे एक अच्छी स्थिति में लौटाता है, और उड़ान-में काम फिर से करने में सुरक्षित है (दावा किए jobs, [idempotent](https://en.wikipedia.org/wiki/Idempotence) ऑपरेशन)।
- कोई वास्तविक समय में नहीं देख रहा: बिना निगरानी के devices, रात भर के batch सिस्टम, दूरस्थ स्थापनाएँ।
- आप पहले से निकासों का पर्यवेक्षण करते हैं, और आपको लापता आधा चाहिए: चुप ठहरावों को ऐसे निकासों में बदलना जिन्हें supervisor देख सके।
- आप ऐसे प्लेटफ़ॉर्म पर चलते हैं जो सस्ते में एक वॉचडॉग देता है: systemd `WatchdogSec=`, Kubernetes liveness probes, board पर एक hardware वॉचडॉग।

## कब उपयोग न करें

- काम की वैध रूप से असीमित या अत्यधिक परिवर्तनशील अवधि है (एक बड़ी रिपोर्ट, एक migration) और आप उसके अंदर एक समझदार प्रगति संकेत परिभाषित नहीं कर सकते। उसे restart करना बस घंटों का काम फेंकेगा।
- restart करना असुरक्षित है: component गैर-idempotent, आधे-लागू दुष्प्रभाव रखता है जिन्हें एक restart दोहराएगा या दूषित करेगा।
- आपको एक विशिष्ट धीमी कॉल ठीक करनी है। उस कॉल पर एक [टाइमआउट](../टाइमआउट/) रखें; वॉचडॉग एक बैकस्टॉप है, विकल्प नहीं।
- आप जानना चाहते हैं कि एक remote साथी जीवित है या नहीं ताकि उसके चारों ओर route कर सकें। वह एक [हार्टबीट](../हार्टबीट/) और विफलता पहचान है, एक वॉचडॉग नहीं।
- अटकाव नियतात्मक है (वही record हमेशा एक अनंत loop ट्रिगर करता है)। एक वॉचडॉग हमेशा उसी अटकाव में restart करेगा; इसके बजाय input को संगरोध में रखें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| चुप अटकाव पहचानता है जिन्हें कोई exception या exit code प्रकट नहीं करता | एक ख़राब जगह रखा kick (एक पृष्ठभूमि timer से) ठीक वही अटकाव छिपाता है जो उसे पकड़ने चाहिए |
| पुनर्प्राप्ति स्वचालित है और विफल component पर निर्भर नहीं | बहुत छोटे timeouts स्वस्थ लेकिन धीमे काम को मारते हैं; बहुत लंबे outages चलते छोड़ते हैं |
| बहुत सरल तंत्र, तर्क करने और भरोसा करने में आसान | restarts in-memory स्टेट और उड़ान-में काम खोते हैं |
| किसी भी कारण से अटकाव ढकता है, उन सहित जिनका आपने पूर्वानुमान नहीं लगाया | बार-बार समाप्तियाँ एक वास्तविक bug छिपा सकती हैं जब तक आप उन्हें गिनें और alert न करें |
| हर परत पर उपलब्ध: hardware, init सिस्टम, orchestrator, parent प्रक्रिया | वॉचडॉग को स्वतंत्र बनाने के लिए एक प्रक्रिया सीमा या बाहरी निर्भरता जोड़ता है |

केंद्रीय तनाव पहचान गति और झूठे सकारात्मकों के बीच है। timeout सबसे धीमे सामान्य चक्र से लंबा होना चाहिए, garbage collection विरामों और भार उछालों के लिए गुंजाइश के साथ, फिर भी इतना छोटा कि एक वास्तविक अटकाव टिका न रहे। चक्र समयों का वितरण मापें, timeout को एक ऊँचे percentile के एक उदार गुणक पर सेट करें, और चक्रों को छोटा और अधिक एकसमान बनाएँ (छोटे batches, प्रति-कॉल timeouts) ताकि “धीमा” और “अटका” के बीच का अंतर चौड़ा हो।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **महत्वपूर्ण पथ से kick करें।** kick को उस काम के बाद बैठना चाहिए जिसकी वह गवाही देता है। अगर कई loops सभी को स्वस्थ होना चाहिए, तो हर एक से प्रगति रिपोर्ट करवाएँ और केवल तब kick करें जब अंतिम kick के बाद से सभी ने रिपोर्ट किया हो।
- **स्वतंत्रता ही सब कुछ है।** वॉचडॉग component का विफलता क्षेत्र साझा नहीं कर सकता। Node.js में, उसी प्रक्रिया में एक timer एक अवरुद्ध event loop नहीं पहचान सकता; एक parent प्रक्रिया, एक worker thread, या प्लेटफ़ॉर्म उपयोग करें।
- **खिड़की वाले वॉचडॉग।** कुछ hardware वॉचडॉग *बहुत जल्दी* आने वाले kicks भी अस्वीकार करते हैं, जो लगातार kick करने वाले एक बेलगाम loop को पकड़ता है। आप एक न्यूनतम अंतराल जाँचकर software में वही विचार लागू कर सकते हैं।
- **मारने से पहले प्रमाण पकड़ें।** अगर संभव हो, तो समाप्ति पर एक heap snapshot, thread dump, या core dump माँगें ताकि अटकाव का बाद में निदान हो सके।
- **समाप्तियाँ गिनें।** एक समाप्ति एक घटना संकेत है। एक metric जारी करें, और समाप्तियाँ दोहराने पर बढ़ाएँ (बाहर निकलें, किसी को page करें), जैसे एक [सुपरवाइज़र ट्री](../सुपरवाइज़र-ट्री/) restart तीव्रता उपयोग करता है।
- **readiness जीवंतता नहीं है।** Kubernetes में, एक liveness probe एक वॉचडॉग है और container restart करता है; एक readiness probe केवल उसे load balancing से हटाता है। एक liveness probe को downstream सर्विसों पर निर्भर न बनाएँ, वरना एक डेटाबेस outage हर pod restart करेगा। [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/) देखें।
- **अटकाकर टेस्ट करें।** एक दोष inject करें जो कभी resolve न होने वाले promise की प्रतीक्षा करे, और assert करें कि वॉचडॉग fire होता है, प्रक्रिया restart होती है, और दावा किया काम पुनःप्रयास होता है।

## ज्ञात उपयोग

- माइक्रोकंट्रोलरों और सर्वर baseboard management controllers में hardware वॉचडॉग timers, जो firmware के kick करना बंद करने पर processor reset करते हैं।
- लिनक्स kernel वॉचडॉग API (`/dev/watchdog`), जो user-space daemon के device पर लिखना बंद करने पर मशीन reboot करता है।
- सिस्टमडी की `WatchdogSec=` सर्विस setting: सर्विस को अंतराल के भीतर `sd_notify` के ज़रिए `WATCHDOG=1` भेजना होगा, वरना systemd उसे विफल मानता है और अपनी restart नीति लागू करता है।
- क्यूबरनेटीज़ liveness probes, जो उत्तर देना बंद करने वाले containers restart करते हैं।
- एर्लांग का `heart` module, जो एक बाहरी port प्रोग्राम से Erlang runtime की निगरानी करता है और heartbeats रुकने पर उसे restart करता है।
- नासा का Mars Pathfinder lander 1997 में, जहाँ एक priority inversion के कारण एक task अपनी समय-सीमा चूका और एक वॉचडॉग-शैली जाँच ने बार-बार सिस्टम resets ट्रिगर किए; इंजीनियरों ने पृथ्वी से इसका निदान किया और patch किया।

## संबंधित पैटर्न

- [सुपरवाइज़र ट्री](../सुपरवाइज़र-ट्री/): बाहर निकलने वाले components restart करता है; वॉचडॉग अटकावों को ऐसे निकासों में बदलता है जिन्हें वह देख सके।
- [हार्टबीट](../हार्टबीट/): एक वितरित सिस्टम में साथियों के बीच जीवंतता संकेत, विफलता पहचानने और failover ट्रिगर करने के लिए उपयोग, प्रेषक को reset करने के लिए नहीं।
- [टाइमआउट](../टाइमआउट/): एक ऑपरेशन को अंदर से सीमित करता है; वॉचडॉग बाहरी बैकस्टॉप है जब एक timeout ग़ायब है।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): बाहरी जाँचों के लिए स्वास्थ्य उजागर करता है, अक्सर एक वॉचडॉग-जैसे liveness probe द्वारा उपभोग।
- [लेट इट क्रैश](../लेट-इट-क्रैश/): यह विचार साझा करता है कि एक ज्ञात स्थिति में reset करना एक अज्ञात को सुधारने से बेहतर है।
- [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/): तेज़ी से विफल होने वाले component को शायद ही एक वॉचडॉग चाहिए; जो अटक सकता है उसे हमेशा चाहिए।
- [स्टेडी स्टेट](../स्टेडी-स्टेट/): एक सिस्टम को बिना निगरानी चलाता रखता है, जिसे वॉचडॉग व्यावहारिक बनाते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Wikipedia, “Watchdog timer”। <https://en.wikipedia.org/wiki/Watchdog_timer>
- Jack Ganssle, “Great Watchdog Timers For Embedded Systems”, The Ganssle Group। ऐसे वॉचडॉग डिज़ाइन करने की एक व्यावहारिक मार्गदर्शिका जो वास्तव में विफलताएँ पकड़ें।
- The Linux Kernel दस्तावेज़ीकरण, “The Linux Watchdog driver API”। <https://docs.kernel.org/watchdog/watchdog-api.html>
- systemd दस्तावेज़ीकरण, `systemd.service` (`WatchdogSec=` देखें)। <https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html>
- systemd दस्तावेज़ीकरण, `sd_notify`। <https://www.freedesktop.org/software/systemd/man/latest/sd_notify.html>
- Kubernetes दस्तावेज़ीकरण, “Configure Liveness, Readiness and Startup Probes”। <https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/>
- Erlang/OTP दस्तावेज़ीकरण, `heart`। <https://www.erlang.org/doc/apps/kernel/heart.html>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, दूसरा संस्करण, Pragmatic Bookshelf, 2018। अवरुद्ध threads और उन्हें सीमित करने वाले स्थिरता पैटर्न ढकती है। <https://pragprog.com/titles/mnee2/release-it-second-edition/>
