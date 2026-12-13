---
title: वर्क स्टीलिंग
slug: वर्क-स्टीलिंग
category: concurrency
kind: pattern
summary: हर worker को tasks की उसकी अपनी double-ended कतार दें और निष्क्रिय workers को एक व्यस्त worker की कतार के दूर वाले छोर से चोरी करने दें, ताकि भार एक साझा केंद्रीय कतार के बिना स्वयं संतुलित हो।
aliases:
  - वर्क स्टीलिंग
  - कार्य चोरी
  - वर्क-स्टीलिंग शेड्यूलर
  - टास्क चोरी
  - Work Stealing
  - Work-stealing scheduler
  - Task stealing
tags:
  - scheduling
  - load-balancing
  - parallelism
  - multicore
related:
  - फ़ोर्क-जॉइन
  - थ्रेड-पूल
  - प्रोड्यूसर-कंज़्यूमर
  - प्रतिस्पर्धी-कंज़्यूमर
  - रिंग-बफ़र
  - स्ट्रक्चर्ड-कॉनकरेंसी
  - बैरियर
---
# वर्क स्टीलिंग

## सारांश

एक कार्य-चोरी scheduler में, हर worker thread tasks की एक double-ended कतार (deque) का स्वामी है। एक worker अपने बनाए tasks को अपने deque के तल पर धकेलता है और काम भी तल से निकालता है। जब उसका deque ख़ाली होता है, तो वह एक चोर बनता है: वह यादृच्छिक रूप से एक दूसरा worker चुनता है और उस worker के deque के *शीर्ष* से एक task चुराता है। व्यस्त workers शायद ही कभी साझा स्थिति छूते हैं, निष्क्रिय workers जल्दी काम पाते हैं, और भार स्वयं संतुलित होता है, यही कारण है कि लगभग हर आधुनिक task runtime इसका उपयोग करता है।

## अन्य नाम

वर्क-स्टीलिंग शेड्यूलर (Work-stealing scheduler), टास्क चोरी (task stealing)। विपरीत नीति, जहाँ व्यस्त workers अतिरिक्त tasks को निष्क्रिय वालों या एक केंद्रीय कतार पर धकेलते हैं, को work sharing कहा जाता है।

## उद्देश्य

गतिशील रूप से बने, असमान आकार के tasks पर हर worker को व्यस्त रखें, जितना हो सके कम समकालन और जितनी हो सके अधिक cache [locality](https://en.wikipedia.org/wiki/Locality_of_reference) के साथ।

## समस्या

एक search टीम को एक schema बदलाव के बाद एक product catalog को फिर से index करना है। catalog एक श्रेणी पेड़ है: “Home” में “Kitchen” है, जिसमें “Small appliances” है, जिसमें “Kettles” है, और इसी तरह, हर स्तर पर products के साथ। कुछ शाखाएँ छोटी हैं; अकेले “Electronics” में 40% products हैं। कोई पहले से पेड़ का आकार नहीं जानता; आप children केवल एक श्रेणी पृष्ठ लाकर खोजते हैं।

पहला प्रयास आठ workers में से हर एक को एक शीर्ष-स्तरीय श्रेणी सौंपता है। सात मिनटों में पूरे होते हैं, और “Electronics” worker एक घंटा चलता है। दूसरा प्रयास हर task को एक साझा कतार में रखता है जिससे सभी workers खींचते हैं। संतुलन अब अच्छा है, लेकिन हर लाई गई श्रेणी दर्जनों नए tasks धकेलती है, और साझा कतार program की सबसे गर्म object बन जाती है: एक multi-threaded runtime में हर push और pop एक ही lock या atomic पर विवाद करता है, और कतार breadth-first बढ़ती है, एक साथ memory में सैकड़ों हज़ार लंबित product tasks रखते हुए।

job को साझा कतार जैसा गतिशील संतुलन चाहिए, साझा कतार के बिना।

## संदर्भ और प्रभावी कारक

- **tasks tasks बनाते हैं।** recursive और पेड़-आकार का काम ([फ़ोर्क-जॉइन](../फ़ोर्क-जॉइन/), graph traversal, parsers, crawlers) चलते समय अपना काम उत्पन्न करता है।
- **task लागतें अप्रत्याशित हैं।** स्थिर विभाजन नहीं जान सकता कि कौन सी शाखा महँगी है।
- **साझा कतारें विवाद करती हैं।** एक अकेली कतार जिसे हर worker हर ऑपरेशन पर छूता है कई cores पर scaling को सीमित करती है।
- **locality लाभ देती है।** एक worker द्वारा बनाया गया task आमतौर पर उस डेटा पर काम करता है जिसे उस worker ने अभी छुआ है और अभी भी cache में है।
- **memory सीमित रहनी चाहिए।** एक बड़े पेड़ का breadth-first विस्तार depth-first विस्तार की तुलना में कहीं अधिक लंबित काम रख सकता है।
- **निष्क्रिय workers बर्बादी हैं।** लेकिन काम खोजने की भी कुछ लागत है, इसलिए जब हर कोई व्यस्त हो तो खोजना सस्ता और दुर्लभ होना चाहिए।

## समाधान

हर worker को दो प्रकार की पहुँच के साथ एक [double-ended queue](https://en.wikipedia.org/wiki/Double-ended_queue) दें:

- **स्वामी तल पर काम करता है।** यह नए बने tasks को तल पर धकेलता है और तल से निकालता है। वह last in, first out है, इसलिए स्वामी depth-first चलता है, सबसे ताज़ा और सबसे cache-अनुकूल tasks पर, और अपना deque छोटा रखता है।
- **चोर शीर्ष से लेते हैं।** जब एक worker का अपना deque ख़ाली हो, तो वह एक शिकार चुनता है, आमतौर पर यादृच्छिक रूप से, और शिकार के deque के शीर्ष पर सबसे पुराना task चुराता है। recursive कार्यभारों में सबसे पुराना task सबसे बड़ी शेष उप-समस्या (एक पूरा उप-पेड़) होने की प्रवृत्ति रखता है, इसलिए एक चोरी बहुत काम स्थानांतरित करती है और चोर शायद ही वापस आते हैं।

क्योंकि स्वामी और चोर विपरीत छोरों पर काम करते हैं, वे केवल तब टकराते हैं जब deque में एक item बचा हो। Chase-Lev deque जैसे समवर्ती कार्यान्वयन स्वामी के push और pop को लगभग मुफ़्त बनाते हैं, और अंतिम item पर race को निपटाने के लिए एक अकेला [compare-and-swap](https://en.wikipedia.org/wiki/Compare-and-swap) उपयोग करते हैं।

रॉबर्ट ब्लूमोफ़ और चार्ल्स लेइसरसन ने 1999 में साबित किया कि यादृच्छिक कार्य चोरी कुल काम *T₁* और महत्वपूर्ण-पथ लंबाई *T∞* वाली एक पूरी तरह सख़्त multithreaded गणना को *P* processors पर अपेक्षित समय *T₁/P + O(T∞)* में निष्पादित करती है, जो asymptotically इष्टतम है, और अधिकतम *P* गुना क्रमिक स्थान के साथ। विचार कम से कम एफ़. वॉरेन बर्टन और एम. रोनन स्लीप के functional programs पर 1981 के काम तक जाता है, और Cilk भाषा ने इसे व्यावहारिक बनाया।

प्रतिभागी हैं:

- **Worker**: एक thread (या, उदाहरण में, एक asynchronous लूप) जो tasks निष्पादित करता है।
- **Deque**: प्रति worker एक; स्वामी के लिए तल, चोरों के लिए शीर्ष।
- **Task**: काम की एक इकाई जो अपने worker के deque पर और tasks spawn कर सकती है।
- **शिकार चयन**: आमतौर पर समान यादृच्छिक, कभी-कभी निकट cores की ओर झुका हुआ।
- **समाप्ति पहचान और parking**: जब चुराने को कुछ न हो तो निष्क्रिय workers कैसे सोते हैं, और scheduler कैसे जानता है कि सारा काम हो गया।

## संरचना

```mermaid
flowchart LR
    subgraph W1[Worker 1: busy]
        D1["deque: top [crawl Electronics/TV] ... [reindex P-17] bottom"]
    end
    subgraph W2[Worker 2: busy]
        D2["deque: top [crawl Garden] ... bottom"]
    end
    subgraph W3[Worker 3: idle]
        D3["deque: empty"]
    end
    W1 -- "push/pop bottom (LIFO)" --> D1
    W2 -- "push/pop bottom (LIFO)" --> D2
    W3 -. "steal top (oldest, biggest)" .-> D1
```

workers 1 और 2 व्यस्त हैं, हर एक किसी और को छुए बिना अपने deque के तल पर depth-first काम कर रहा है। worker 3 का काम ख़त्म हो गया है, वह यादृच्छिक रूप से worker 1 चुनता है, और worker 1 के deque के शीर्ष पर task चुराता है, जो एक पूरी अनखोजी उपश्रेणी है। worker 3 फिर उस उप-पेड़ को अपने deque में विस्तारित करता है और फिर से चोरी किए बिना लंबे समय तक व्यस्त रहता है।

## उदाहरण

यह scheduler नीति को एक asynchronous crawl पर लागू करता है। एक अकेले JavaScript thread में “workers” समवर्ती async loops हैं, इसलिए उदाहरण in-flight I/O को worker गिनती पर सीमित करता है और scheduling अनुशासन (अपना-deque LIFO, सबसे-पुराना-चुराएँ FIFO, सोना और जागना, समाप्ति) ठीक वैसे दिखाता है जैसे एक multi-threaded runtime इसका उपयोग करता है। एक multi-threaded runtime में deque को lock-मुक्त Chase-Lev algorithm चाहिए होगा; यहाँ event loop हर ऑपरेशन को परमाणु बनाता है।

```typescript
export class WorkDeque<T> {
  private items: (T | undefined)[] = new Array(16);
  private top = 0;    // next index a thief takes
  private bottom = 0; // next free index for the owner

  get size(): number {
    return this.bottom - this.top;
  }

  pushBottom(item: T): void {
    if (this.size === this.items.length) this.grow();
    this.items[this.bottom % this.items.length] = item;
    this.bottom++;
  }

  popBottom(): T | undefined {
    if (this.size === 0) return undefined;
    this.bottom--;
    return this.take(this.bottom);
  }

  stealTop(): T | undefined {
    if (this.size === 0) return undefined;
    const item = this.take(this.top);
    this.top++;
    return item;
  }

  private take(index: number): T | undefined {
    const slot = index % this.items.length;
    const item = this.items[slot];
    this.items[slot] = undefined; // let the garbage collector reclaim finished tasks
    return item;
  }

  private grow(): void {
    const next = new Array<T | undefined>(this.items.length * 2);
    for (let i = this.top; i < this.bottom; i++) next[i % next.length] = this.items[i % this.items.length];
    this.items = next;
  }
}

export type Job = (spawn: (child: Job) => void) => Promise<void>;
export interface WorkerStats { executed: number; stolen: number }

export class WorkStealingScheduler {
  private readonly deques: WorkDeque<Job>[];
  private readonly stats: WorkerStats[];
  private readonly sleepers: Array<() => void> = [];
  private readonly errors: unknown[] = [];
  private outstanding = 0; // queued plus running

  constructor(private readonly workers: number, private readonly random: () => number = Math.random) {
    this.deques = Array.from({ length: workers }, () => new WorkDeque<Job>());
    this.stats = Array.from({ length: workers }, () => ({ executed: 0, stolen: 0 }));
  }

  async run(roots: readonly Job[]): Promise<WorkerStats[]> {
    roots.forEach((job, i) => this.submit(i % this.workers, job));
    await Promise.all(this.deques.map((_, id) => this.workerLoop(id)));
    if (this.errors.length > 0) throw new AggregateError(this.errors, `${this.errors.length} jobs failed`);
    return this.stats;
  }

  private submit(workerId: number, job: Job): void {
    this.outstanding++;
    this.deques[workerId].pushBottom(job);
    this.sleepers.shift()?.(); // wake one idle worker so it can steal
  }

  private async workerLoop(id: number): Promise<void> {
    for (;;) {
      const job = this.deques[id].popBottom() ?? this.steal(id);
      if (job) {
        try {
          await job((child) => this.submit(id, child)); // children go to this worker's own deque
        } catch (error) {
          this.errors.push(error);
        } finally {
          this.stats[id].executed++;
          if (--this.outstanding === 0) for (const wake of this.sleepers.splice(0)) wake();
        }
        continue;
      }
      if (this.outstanding === 0) return; // nothing queued or running anywhere: done
      await new Promise<void>((resolve) => this.sleepers.push(resolve));
    }
  }

  private steal(thief: number): Job | undefined {
    const start = Math.floor(this.random() * this.workers);
    for (let k = 0; k < this.workers; k++) {
      const victim = (start + k) % this.workers;
      if (victim === thief) continue;
      const job = this.deques[victim].stealTop();
      if (job) {
        this.stats[thief].stolen++;
        return job;
      }
    }
    return undefined;
  }
}
```

crawl स्वयं एक recursive job है। हर श्रेणी पृष्ठ प्रति उपश्रेणी एक job और प्रति product एक job spawn करता है, और scheduler इसका ध्यान रखता है कि कौन क्या चलाता है।

```typescript
interface CategoryPage { id: string; childCategoryIds: string[]; productIds: string[] }

declare function fetchCategory(id: string): Promise<CategoryPage>;
declare function reindexProduct(productId: string): Promise<void>;

let reindexed = 0;

const crawl = (categoryId: string): Job => async (spawn) => {
  const page = await fetchCategory(categoryId);
  for (const childId of page.childCategoryIds) spawn(crawl(childId));
  for (const productId of page.productIds) {
    spawn(async () => {
      await reindexProduct(productId);
      reindexed++;
    });
  }
};

const scheduler = new WorkStealingScheduler(8);
const stats = await scheduler.run(["electronics", "home", "garden", "toys"].map(crawl));

console.log(`reindexed ${reindexed} products`);
console.table(stats); // a high "stolen" count on one worker shows it helped with Electronics
```

आठ workers के लिए चार roots स्थिर असाइनमेंट के तहत आधे workers को निष्क्रिय छोड़ देंगे। यहाँ निष्क्रिय workers तुरंत व्यस्त वालों से सबसे पुराने jobs चुराते हैं, जो उपश्रेणी crawls हैं, इसलिए कुछ fetches के भीतर सभी आठ व्यस्त होते हैं और अंतिम product तक व्यस्त रहते हैं। हर worker अभी भी अपने deque पर depth-first चलता है, जो लंबित product jobs की संख्या छोटी रखता है।

## कब उपयोग करें

- tasks गतिशील रूप से उप-tasks बनाते हैं: पुनरावर्ती विभाजन और विजय, पेड़ और ग्राफ़ का भ्रमण, क्रॉलर, कंपाइलर, बिल्ड सिस्टम।
- task लागतें व्यापक रूप से भिन्न हैं और उनका अनुमान नहीं लगाया जा सकता, इसलिए स्थिर विभाजन workers को निष्क्रिय छोड़ता है।
- कई cores एक अकेली साझा कतार पर विवाद करेंगे।
- आप एक सामान्य-उद्देश्य task runtime बना या चुन रहे हैं जिसे प्रति-कार्यभार tuning के बिना अच्छा प्रदर्शन करना होगा।

## कब उपयोग न करें

- tasks एकसमान हैं और पहले से ज्ञात हैं। एक स्थिर विभाजन या एक सरल parallel लूप सस्ता और तर्क करने में आसान है।
- tasks चलते tasks द्वारा spawn होने के बजाय बाहर से आते हैं (HTTP requests, कतार संदेश)। [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) या एक [थ्रेड पूल](../थ्रेड-पूल/) के साथ एक साझा कतार सरल है, और request दरों पर विवाद शायद ही bottleneck होता है।
- tasks को एक सख़्त वैश्विक क्रम या प्राथमिकता से चलना होगा। चोरी निष्पादन को पुनर्क्रमित करती है; एक प्राथमिकता कतार या एक अकेली क्रमबद्ध कतार उपयोग करें।
- tasks संसाधनों (एक GPU, एक विशिष्ट socket, एक thread-affine UI toolkit) से बँधे हैं और किसी भी worker पर नहीं चल सकते।
- आपके पास मुट्ठी भर workers और मोटे tasks हैं। तंत्र की लागत असंतुलन से अधिक है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| अनियमित, गतिशील काम के लिए स्वचालित भार संतुलन | समवर्ती deques सूक्ष्म हैं; सही lock-मुक्त versions को सावधान memory क्रम चाहिए |
| स्वामी शायद ही समकालित करते हैं; विवाद केवल तब दिखता है जब कोई निष्क्रिय हो | निष्पादन क्रम अनियतात्मक है, जो debugging को जटिल बनाता है |
| LIFO स्थानीय निष्पादन caches को गर्म और memory को सीमित रखता है | चुराए tasks locality खोते हैं और दूरस्थ memory छू सकते हैं |
| fork-join गणनाओं के लिए सिद्ध रूप से कुशल | चोरी प्रयासों पर घूमते निष्क्रिय workers CPU बर्बाद करते हैं जब तक वे park न हों |
| core गिनती बढ़ने पर कोई केंद्रीय bottleneck नहीं | tasks के बीच कोई वैश्विक प्राथमिकता या निष्पक्षता नहीं |

केंद्रीय तनाव locality और संतुलन के बीच है। अपने tasks को depth-first चलाना सबसे कुशल चीज़ है जो एक worker कर सकता है, और चोरी असंतुलन ठीक करने के लिए जान-बूझकर उस locality को तोड़ती है। कार्य चोरी चोरी को दुर्लभ और बड़ा बनाकर तनाव हल करती है: चोर सबसे पुराना, सबसे बड़ा task लेते हैं, इसलिए हर चोरी स्थानीय काम का एक लंबा खंड ख़रीदती है। जब चोरी बार-बार हो, तो इसका आमतौर पर मतलब है कि tasks बहुत छोटे हैं या कार्यभार उससे लाभ लेने के लिए बहुत सपाट है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक सिद्ध deque उपयोग करें।** Chase-Lev circular deque मानक lock-मुक्त डिज़ाइन है; कमज़ोर memory मॉडलों के लिए सही कार्यान्वयन सूक्ष्म हैं, इसलिए अपना लिखने के बजाय एक library या runtime को प्राथमिकता दें।
- **निष्क्रिय workers को park करें।** विफल चोरियों पर घूमना CPU जलाता है। वास्तविक schedulers चोरी के कुछ दौर आज़माते हैं, फिर सोते हैं, और नया काम दिखने पर जगाए जाते हैं, उदाहरण में `sleepers` की तरह।
- **समाप्ति को सही ढंग से पहचानें।** पंक्तिबद्ध और चलते tasks गिनें, जैसा `outstanding` करता है, या एक चरण counter उपयोग करें। केवल यह जाँचना कि सभी deques ख़ाली हैं उन tasks को छोड़ देता है जो चल रहे हैं और children spawn करने वाले हैं।
- **कभी-कभी आधा चुराएँ।** कुछ runtimes सपाट कार्यभारों के लिए चोरियों की संख्या घटाने के लिए एक शिकार के deque का आधा एक बार में चुराते हैं।
- **join का ध्यान रखें।** fork-join runtimes में एक worker जो एक child की प्रतीक्षा करता है उसे thread रोकने के बजाय प्रतीक्षा करते समय दूसरे tasks (अपने या चुराए) चलाने चाहिए।
- **चोरियाँ मापें।** निष्पादित और चुराए tasks के प्रति-worker counters, जैसे यहाँ `WorkerStats`, जल्दी दिखाते हैं कि क्या काम बहुत बारीक या ख़राब वितरित है।

## ज्ञात उपयोग

- सिल्क और ओपनसिल्क, शोध भाषाएँ जहाँ कार्य चोरी विकसित और विश्लेषित हुई।
- जावा का `ForkJoinPool`, जो parallel streams और `CompletableFuture` async methods के लिए डिफ़ॉल्ट executor के रूप में भी काम करता है।
- डॉटनेट thread pool, जो हर worker thread को एक स्थानीय कतार देता है और निष्क्रिय threads को दूसरों से चुराने देता है।
- गो runtime scheduler, जहाँ हर तार्किक processor के पास goroutines की एक स्थानीय run कतार है और निष्क्रिय processors दूसरों से चुराते हैं।
- टोकियो, Rust का asynchronous runtime, जिसका multi-threaded scheduler चोरी के साथ प्रति-worker कतारें उपयोग करता है।
- रस्ट के लिए रेयॉन और C++ के लिए इंटेल oneTBB।

## संबंधित पैटर्न

- [फ़ोर्क-जॉइन](../फ़ोर्क-जॉइन/): वह program संरचना जिसे कार्य चोरी सबसे अच्छा schedule करती है; विभाजन-संयोजन *क्या* समानांतर में चलाना है, कार्य चोरी *कहाँ* और *कब*।
- [थ्रेड पूल](../थ्रेड-पूल/): पुनः उपयोग योग्य workers का एक समूह; एक अकेली साझा कतार वाला pool work-sharing विकल्प है।
- [प्रोड्यूसर-कंज़्यूमर](../प्रोड्यूसर-कंज़्यूमर/): उत्पादकों और उपभोक्ताओं के बीच एक साझा buffer, जो ठीक वह केंद्रीय कतार है जिससे कार्य चोरी बचती है।
- [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/): एक साझा संदेश कतार के ज़रिए प्रक्रियाओं या मशीनों में भार संतुलन।
- [रिंग बफ़र](../रिंग-बफ़र/): Chase-Lev deques और उदाहरण के `WorkDeque` के पीछे का circular array।
- [स्ट्रक्चर्ड कॉनकरेंसी](../स्ट्रक्चर्ड-कॉनकरेंसी/): दायरे जो spawn किए tasks के स्वामी हैं, जिन्हें कार्य-चोरी runtimes अक्सर निष्पादित करते हैं।
- [बैरियर](../बैरियर/): एक चरण-आधारित विकल्प जहाँ workers काम साझा करने के बजाय एक-दूसरे की प्रतीक्षा करते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Robert D. Blumofe और Charles E. Leiserson, “Scheduling Multithreaded Computations by Work Stealing”, *Journal of the ACM*, 46(5), 1999। <https://doi.org/10.1145/324133.324234>
- Matteo Frigo, Charles E. Leiserson, और Keith H. Randall, “The Implementation of the Cilk-5 Multithreaded Language”, Proceedings of the ACM SIGPLAN Conference on Programming Language Design and Implementation (PLDI), 1998। <https://doi.org/10.1145/277650.277725>
- David Chase और Yossi Lev, “Dynamic Circular Work-Stealing Deque”, Proceedings of the ACM Symposium on Parallelism in Algorithms and Architectures (SPAA), 2005। <https://doi.org/10.1145/1073970.1073974>
- Nimar S. Arora, Robert D. Blumofe, और C. Greg Plaxton, “Thread Scheduling for Multiprogrammed Multiprocessors”, Proceedings of the ACM Symposium on Parallel Algorithms and Architectures (SPAA), 1998।
- F. Warren Burton और M. Ronan Sleep, “Executing Functional Programs on a Virtual Tree of Processors”, Proceedings of the Conference on Functional Programming Languages and Computer Architecture, 1981।
- Maurice Herlihy, Nir Shavit, Victor Luchangco, और Michael Spear, *The Art of Multiprocessor Programming*, दूसरा संस्करण, Morgan Kaufmann, 2020।
- Carl Lerche, “Making the Tokio scheduler 10x faster”, Tokio blog, 2019। <https://tokio.rs/blog/2019-10-scheduler>
- Oracle, Java SE 21 API दस्तावेज़ीकरण, “ForkJoinPool”। <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ForkJoinPool.html>
- Wikipedia, “Work stealing”। <https://en.wikipedia.org/wiki/Work_stealing>
