---
title: शेड्यूलर एजेंट सुपरवाइज़र
slug: शेड्यूलर-एजेंट-सुपरवाइज़र
category: cloud
kind: pattern
summary: एक बहु-चरणीय वितरित ऑपरेशन का समन्वय एक scheduler से करें जो चरण चलाता है, agents से जो हर दूरस्थ सर्विस को कॉल करते हैं, और एक supervisor से जो अटके या विफल चरण पहचानता और उबारता है।
aliases:
  - शेड्यूलर एजेंट सुपरवाइज़र
  - अनुसूचक-अभिकर्ता-पर्यवेक्षक
  - Scheduler Agent Supervisor
tags:
  - workflow
  - orchestration
  - resilience
  - distributed-systems
related:
  - सागा
  - कम्पेन्सेटिंग-ट्रांज़ैक्शन
  - प्रोसेस-मैनेजर
  - ऑर्केस्ट्रेशन
  - लीडर-चुनाव
  - रीट्राई
  - सुपरवाइज़र-ट्री
  - लीज़
---
# शेड्यूलर एजेंट सुपरवाइज़र

## सारांश

शेड्यूलर एजेंट सुपरवाइज़र एक लंबे, बहु-चरणीय वितरित ऑपरेशन को चलाने के काम को तीन भूमिकाओं में बाँटता है। scheduler चरणों से होकर काम करता है और प्रगति को एक टिकाऊ स्टेट भंडार में रिकॉर्ड करता है। agents हर दूरस्थ सर्विस की कॉलों को लपेटते हैं। supervisor स्वतंत्र रूप से चलता है, विफल या रुके चरणों के लिए स्टेट भंडार को scan करता है, और तय करता है कि उनका पुनःप्रयास करना है, अब तक किया काम पलटना है, या एक व्यक्ति तक बढ़ाना है।

## उद्देश्य

कई दूरस्थ सर्विसों और संसाधनों में फैले एक workflow को क्षणिक विफलताओं, crashed workers, और लटकी कॉलों से स्वचालित रूप से उबरने दें, और सुसंगत रूप से समाप्त होने दें, या तो अपना काम पूरा करके या उसे साफ़-सुथरा पलटकर।

## समस्या

एक यात्रा कंपनी packages बेचती है जो एक उड़ान, एक होटल कमरा, और एक किराये की कार को जोड़ते हैं। एक package बुक करने का मतलब है तीन साझेदार APIs को कॉल करना, हर एक की अपनी latency, त्रुटि मोड, और रखरखाव खिड़कियाँ, और फिर ग्राहक के card से शुल्क लेना।

पहले वर्ज़न ने पूरी बुकिंग एक HTTP request handler के अंदर चलाई। अधिकांश समय यह काम करता था। फिर समस्याएँ आईं। होटल API कभी-कभी 90 सेकंड लेता था और load balancer request को 60 पर काट देता था, एक उड़ान बुक छोड़कर और किसी को इसकी जानकारी नहीं। एक तैनाती ने कुछ सौ बुकिंग के बीच में booking सर्विस को restart किया; उन ग्राहकों के पास एक उड़ान और एक होटल रह गया लेकिन कोई कार नहीं, और कोई रिकॉर्ड नहीं कि कौन सा चरण पहुँचा था। एक साझेदार ने एक server त्रुटि लौटाई, कोड ने exception फेंका, और जो उड़ान पहले से आरक्षित थी वह दिनों बाद एक support agent द्वारा हाथ से रद्द किए जाने तक आरक्षित रही।

हर विफलता की एक ही जड़ थी: प्रगति केवल एक प्रक्रिया की memory में रहती थी, इसलिए जब वह प्रक्रिया मरी या हार मानी, तो किसी को नहीं पता था कि क्या हुआ, और कोई काम पूरा करने या पलटने के लिए ज़िम्मेदार नहीं था।

## संदर्भ और प्रभावी कारक

- **दूरस्थ चरण स्वतंत्र रूप से विफल होते हैं।** कोई भी साझेदार किसी भी समय धीमा, बंद हो सकता है, या एक त्रुटि लौटा सकता है।
- **प्रक्रियाएँ मरती हैं।** तैनातियाँ, crashes, और scaling इवेंट एक task के बीच में workers को मारते हैं।
- **कुछ विफलताएँ क्षणिक हैं, कुछ नहीं।** एक timeout एक पुनःप्रयास का हक़दार है; “कमरा अब उपलब्ध नहीं” नहीं।
- **आंशिक पूर्णता महँगी है।** होटल के बिना एक बुक उड़ान बिज़नेस को पैसा देती है और ग्राहक को भ्रमित करती है।
- **कोई वितरित ट्रांज़ैक्शन नहीं।** साझेदार APIs एक [two-phase commit](https://en.wikipedia.org/wiki/Two-phase_commit_protocol) में भाग नहीं ले सकते; हर चरण अपने आप commit होता है।
- **पुनर्प्राप्ति लॉजिक को काम दोहराना नहीं चाहिए।** अगर एक चरण का परिणाम खो गया, तो उसका पुनःप्रयास दूसरी उड़ान बुक नहीं करना चाहिए।

## समाधान

“काम करना” को “यह नोटिस करना कि काम ग़लत हुआ” से अलग करें, और सारी प्रगति एक टिकाऊ स्टेट भंडार में रखें जिसे दोनों देख सकें।

- **Scheduler।** एक request प्राप्त करता है, उसके लिए एक स्टेट रिकॉर्ड बनाता है, और उसके चरण क्रम में चलाता है। हर चरण से पहले यह चरण की स्थिति (उदाहरण के लिए, “processing”) और एक समय-सीमा लिखता है, जिसे अक्सर complete-by समय कहा जाता है। हर चरण के बाद यह परिणाम रिकॉर्ड करता है। अगर scheduler crash होता है, तो उसका स्टेट रिकॉर्ड बचा रहता है।
- **Agent।** एक दूरस्थ सर्विस या संसाधन की कॉल को समाहित करता है: protocol, प्रमाणीकरण, एक [टाइमआउट](../टाइमआउट/), और एक idempotency key ताकि एक दोहराई कॉल का कोई अतिरिक्त प्रभाव न हो। आमतौर पर प्रति बाहरी निर्भरता एक agent होता है। agents सफलता या विफलता scheduler को वापस रिपोर्ट करते हैं, सीधे या संदेशों के ज़रिए।
- **Supervisor।** scheduler से अलग, एक timer पर चलता है। यह ऐसे स्टेट रिकॉर्ड खोजता है जिनका वर्तमान चरण विफल हुआ है या जिनकी समय-सीमा बीत गई है। हर एक के लिए यह तय करता है कि क्या करना है: चरण फिर से चलाना (उसे scheduler को वापस सौंपकर), या हार मानकर एक [कम्पेन्सेटिंग ट्रांज़ैक्शन](../कम्पेन्सेटिंग-ट्रांज़ैक्शन/) के ज़रिए पूरे चरणों को पलटना शुरू करना, या पुनःप्रयास समाप्त होने पर task को मानव ध्यान के लिए चिह्नित करना।
- **स्टेट भंडार।** प्रति task एक टिकाऊ रिकॉर्ड: वर्तमान चरण, हर चरण की स्थिति, समय-सीमा, प्रयास गणना, और उसे पलटने के लिए ज़रूरी कोई डेटा।

समय-सीमा एक मौन लटकन को ऐसी चीज़ में बदलती है जिसे supervisor देख सके, और प्रयास गणना supervisor को हमेशा के लिए पुनःप्रयास करने से रोकती है। क्योंकि scheduler और supervisor दोनों एक ही रिकॉर्ड को छू सकते हैं, अपडेट [optimistic concurrency control](https://en.wikipedia.org/wiki/Optimistic_concurrency_control) या रिकॉर्ड पर एक [लीज़](../लीज़/) उपयोग करते हैं, ताकि एक समय में केवल एक actor एक task पर काम करे। अगर आप उपलब्धता के लिए कई supervisor instances चलाते हैं, तो [लीडर चुनाव](../लीडर-चुनाव/) उपयोग करें या रिकॉर्डों को विभाजित करें ताकि दो supervisors कभी एक ही task न उबारें।

## संरचना

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Scheduler
    participant DB as State store
    participant A as Agent (hotel)
    participant H as Hotel API
    participant SV as Supervisor
    C->>S: Book package
    S->>DB: step=hotel, status=processing, completeBy=now+2m
    S->>A: Reserve room (idempotency key)
    A->>H: POST /reservations
    Note over S,A: Scheduler process crashes
    loop every 30 s
        SV->>DB: find processing steps past completeBy
    end
    SV->>DB: attempts+1, status=pending
    SV->>S: resume booking
    S->>A: Reserve room (same key)
    A->>H: POST /reservations (deduplicated)
    S->>DB: step=hotel, status=succeeded
```

scheduler agent को कॉल करने से पहले एक चरण को एक समय-सीमा के साथ processing चिह्नित करता है। अगर scheduler मरता है, तो रिकॉर्ड अपनी समय-सीमा के बाद भी “processing” में रहता है। supervisor का अगला sweep उसे पाता है, प्रयास गणना बढ़ाता है, और task को एक scheduler instance को वापस सौंपता है। क्योंकि agent वही idempotency key भेजता है, साझेदार दोहराए आरक्षण को पहचानता है और दूसरा कमरा बुक करने के बजाय मूल परिणाम लौटाता है। अगर प्रयास सीमा पहुँच जाती है, तो supervisor इसके बजाय task को क्षतिपूर्ति मोड में बदलता है और scheduler पूरे चरणों को उल्टे क्रम में पलटता है।

## उदाहरण

यह TypeScript sketch भूमिकाओं को अलग रखता है। स्टेट भंडार और agents interfaces हैं; एक वास्तविक सिस्टम में भंडार एक डेटाबेस table होगा और agents HTTP clients को लपेटेंगे।

```typescript
type StepName = "flight" | "hotel" | "car" | "payment";
type StepStatus = "pending" | "processing" | "succeeded" | "failed" | "compensation-failed" | "compensated";
type TaskMode = "forward" | "compensating" | "completed" | "aborted" | "needs-attention";

interface StepState { status: StepStatus; attempts: number; completeBy?: number; result?: string; error?: string }

interface BookingTask {
  id: string;
  mode: TaskMode;
  steps: Record<StepName, StepState>;
  version: number;
}

interface TaskStore {
  get(id: string): Promise<BookingTask>;
  save(task: BookingTask): Promise<boolean>; // false if version changed underneath us
  findStalled(now: number): Promise<BookingTask[]>; // processing past completeBy, failed, or compensation-failed
}

interface Agent {
  execute(taskId: string, idempotencyKey: string): Promise<string>; // returns a confirmation reference
  compensate(taskId: string, reference: string): Promise<void>;
}

class PermanentFailure extends Error {}

const ORDER: StepName[] = ["flight", "hotel", "car", "payment"];

export class Scheduler {
  constructor(
    private readonly store: TaskStore,
    private readonly agents: Record<StepName, Agent>,
    private readonly stepTimeoutMs = 120_000,
    private readonly now: () => number = Date.now,
  ) {}

  async run(taskId: string): Promise<void> {
    let task = await this.store.get(taskId);
    if (task.mode === "compensating") return this.compensate(task);

    for (const step of ORDER) {
      if (task.steps[step].status === "succeeded") continue;

      task.steps[step] = { ...task.steps[step], status: "processing", completeBy: this.now() + this.stepTimeoutMs };
      if (!(await this.commit(task))) return; // someone else owns the task now
      task = await this.store.get(taskId);

      try {
        const ref = await this.agents[step].execute(task.id, `${task.id}:${step}`);
        task.steps[step] = { ...task.steps[step], status: "succeeded", result: ref };
      } catch (error) {
        task.steps[step] = { ...task.steps[step], status: "failed", error: String(error) };
        if (error instanceof PermanentFailure) task.mode = "compensating";
        await this.commit(task);
        if (task.mode === "compensating") return this.compensate(await this.store.get(taskId));
        return; // transient: leave it for the supervisor
      }
      if (!(await this.commit(task))) return;
      task = await this.store.get(taskId);
    }
    task.mode = "completed";
    await this.commit(task);
  }

  private async compensate(task: BookingTask): Promise<void> {
    for (const step of [...ORDER].reverse()) {
      const state = task.steps[step];
      if (!["succeeded", "compensation-failed"].includes(state.status) || !state.result) continue;
      try {
        await this.agents[step].compensate(task.id, state.result); // must be idempotent too
      } catch (error) {
        task.steps[step] = { ...state, status: "compensation-failed", error: String(error) };
        await this.commit(task);
        return; // still compensating: the supervisor will resume it
      }
      task.steps[step] = { ...state, status: "compensated" };
      await this.commit(task);
      task = await this.store.get(task.id);
    }
    task.mode = "aborted";
    await this.commit(task);
  }

  private async commit(task: BookingTask): Promise<boolean> {
    const saved = await this.store.save({ ...task, version: task.version + 1 });
    return saved;
  }
}
```

supervisor कभी किसी साझेदार को कॉल नहीं करता। यह केवल स्टेट पढ़ता है, तय करता है, और काम वापस सौंपता है:

```typescript
export class Supervisor {
  constructor(
    private readonly store: TaskStore,
    private readonly resume: (taskId: string) => Promise<void>, // for example, enqueue a "resume" message
    private readonly maxAttempts = 3,
    private readonly now: () => number = Date.now,
  ) {}

  async sweep(): Promise<void> {
    for (const task of await this.store.findStalled(this.now())) {
      if (task.mode !== "forward" && task.mode !== "compensating") continue; // finished or escalated
      const step = ORDER.find((s) => ["processing", "failed", "compensation-failed"].includes(task.steps[s].status));
      if (!step) continue;
      const state = task.steps[step];
      const attempts = state.attempts + 1;

      if (task.mode === "compensating") {
        // Compensation itself stalled: retry it, then ask a human.
        if (attempts > this.maxAttempts) task.mode = "needs-attention";
      } else if (attempts > this.maxAttempts) {
        task.mode = "compensating";
      }
      // A step awaiting compensation keeps its status so the scheduler knows to undo it.
      task.steps[step] = { ...state, status: state.status === "compensation-failed" ? state.status : "pending", attempts };

      const saved = await this.store.save({ ...task, version: task.version + 1 });
      if (saved && task.mode !== "needs-attention") await this.resume(task.id);
      if (saved && task.mode === "needs-attention") console.error(`booking ${task.id} needs manual recovery at step ${step}`);
    }
  }
}

declare const store: TaskStore;
declare const agents: Record<StepName, Agent>;
declare function enqueueResume(taskId: string): Promise<void>;
declare function isLeader(): Promise<boolean>; // see Leader Election

const scheduler = new Scheduler(store, agents);
const supervisor = new Supervisor(store, enqueueResume);

// Scheduler instances consume "start" and "resume" messages.
export const onBookingMessage = (taskId: string) => scheduler.run(taskId);

// Only the elected leader sweeps, every 30 seconds.
setInterval(async () => {
  if (await isLeader()) await supervisor.sweep();
}, 30_000);
```

महत्वपूर्ण गुण यह है कि हर पुनर्प्राप्ति पथ स्टेट भंडार से होकर जाता है। कुछ भी मूल प्रक्रिया के जीवित होने पर निर्भर नहीं, और हर agent कॉल एक स्थिर idempotency key ढोती है, इसलिए supervisor दोहरी बुकिंग के बिना किसी भी task को जितनी बार ज़रूरत हो फिर से शुरू कर सकता है।

## कब उपयोग करें

- एक बिज़नेस ऑपरेशन कई दूरस्थ सर्विसों या संसाधनों में फैला है जो एक ट्रांज़ैक्शन साझा नहीं कर सकते।
- चरण क्षणिक रूप से विफल हो सकते हैं, और आप किसी व्यक्ति के देखे बिना स्वचालित पुनःप्रयास चाहते हैं।
- workers बीच में crash या फिर से तैनात हो सकते हैं, और ऑपरेशन को वह झेलना होगा।
- आंशिक पूर्णता अस्वीकार्य है, इसलिए विफल ऑपरेशनों को क्षतिपूर्ति के ज़रिए पलटना होगा।
- आपको दृश्यता चाहिए कि हर लंबा चलने वाला ऑपरेशन कहाँ है और वह क्यों अटका है।

## कब उपयोग न करें

- काम एक अकेली कॉल या एक डेटाबेस ट्रांज़ैक्शन के अंदर एक छोटा अनुक्रम है। उसके चारों ओर एक [रीट्राई](../रीट्राई/) पर्याप्त है।
- आपके पास एक टिकाऊ workflow engine उपलब्ध है। उस क्षेत्र के उत्पाद आपके लिए scheduler, स्टेट भंडार, timers, और पुनर्प्राप्ति लागू करते हैं; अपना लिखना शायद ही लायक़ है।
- चरण बिना केंद्रीय समन्वयक के इवेंट पर स्वाभाविक रूप से स्वतंत्र प्रतिक्रियाएँ हैं। [कोरियोग्राफ़ी](../कोरियोग्राफ़ी/) बेहतर फ़िट हो सकती है।
- चरणों को idempotent नहीं बनाया जा सकता और उनकी क्षतिपूर्ति नहीं हो सकती। supervisor के पुनःप्रयास दोहराव पैदा करेंगे, और कुछ भी उन्हें ठीक नहीं कर सकता।
- latency बजट तंग और synchronous है। supervisor sweeps पुनर्प्राप्ति में सेकंड या मिनट जोड़ते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| worker crashes झेलता है, क्योंकि प्रगति एक टिकाऊ भंडार में रहती है | बनाने, तैनात करने, और निगरानी करने को तीन भूमिकाएँ, एक स्टेट भंडार, और timers |
| लटकनों को स्पष्ट पुनर्प्राप्ति वाले पहचान योग्य timeouts में बदलता है | पुनर्प्राप्ति supervisor के sweep अंतराल से विलंबित होती है |
| पुनःप्रयास और क्षतिपूर्ति नीति को बिज़नेस चरणों से अलग करता है | हर agent कॉल और क्षतिपूर्ति idempotent होनी चाहिए |
| हर task की प्रगति का एक स्पष्ट, query योग्य रिकॉर्ड देता है | supervisor को स्वयं दोहरी पुनर्प्राप्ति के बिना अत्यधिक उपलब्ध बनाना होगा |
| पुनःप्रयासों को सीमित करता है और automation हार मानने पर मनुष्यों तक बढ़ाता है | टेस्ट करने में जटिल: हर चरण पर, हर मोड में, races के साथ विफलताएँ |

केंद्रीय तनाव स्वायत्तता और नियंत्रण के बीच है। हर scheduler को स्वतंत्र रूप से चलने देना सुखद पथ को सरल और तेज़ रखता है; एक supervisor जोड़ना जो किसी भी समय हस्तक्षेप कर सके आपको विश्वसनीय पुनर्प्राप्ति देता है लेकिन उसी स्टेट को छूने वाला एक दूसरा actor लाता है, उससे जुड़े races और समन्वय के साथ। supervisor का काम संकीर्ण रखें: इसे केवल पहचानना, तय करना, और वापस सौंपना चाहिए, कभी स्वयं बिज़नेस चरण नहीं करने चाहिए। हर स्टेट बदलाव पर versioned writes या leases उपयोग करें, और sweep अंतराल और चरण समय-सीमाओं को इस बात के अनुरूप बनाएँ कि हर साझेदार सामान्यतः कितना समय लेता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **कॉल करने से पहले लिखें।** एक agent बुलाने से पहले एक समय-सीमा के साथ “processing” रिकॉर्ड करें। कॉल के बाद लिखना एक खिड़की छोड़ता है जहाँ एक crash प्रयास का सारा निशान खो देता है।
- **प्रति चरण समय-सीमाएँ चुनें।** एक भुगतान प्राधिकरण और एक होटल आरक्षण की सामान्य अवधियाँ बहुत अलग हैं। एक वैश्विक timeout या तो पुनर्प्राप्ति रोकता है या उसे बहुत जल्दी शुरू करता है।
- **स्थिर idempotency keys उपयोग करें।** उन्हें task ID और चरण नाम से निकालें, जैसा उदाहरण करता है, ताकि पुनःप्रयास और फिर से शुरू करना सुरक्षित हों। [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) देखें।
- **विफलताओं को वर्गीकृत करें।** क्षणिक त्रुटियाँ पुनःप्रयास के लिए supervisor के पास वापस जाती हैं; स्थायी (अमान्य card, कोई उपलब्धता नहीं) सीधे क्षतिपूर्ति पर जाती हैं।
- **क्षतिपूर्तियाँ भी विफल हो सकती हैं।** उन्हें अपने पुनःप्रयासों और एक व्यक्ति तक अंतिम वृद्धि वाले चरणों के रूप में मानें।
- **supervisor को अतिरिक्त रूप से लेकिन अकेले चलाएँ।** leader election या एक lease उपयोग करें, या ID से supervisors के बीच tasks विभाजित करें।
- **सीधी कॉलों के बजाय संदेशों को प्राथमिकता दें।** supervisor द्वारा एक scheduler instance को कॉल करने के बजाय एक “resume” संदेश post करना किसी भी स्वस्थ instance को task उठाने देता है।
- **fault injection से टेस्ट करें।** tests में चरणों की हर जोड़ी के बीच scheduler को मारें, और agents को विफल और लटकाएँ, फिर assert करें कि हर task पूरा या रद्द होकर समाप्त होता है।

## ज्ञात उपयोग

- माइक्रोसॉफ़्ट के *Cloud Design Patterns* मार्गदर्शन (2014) ने पैटर्न प्रस्तुत किया, और Azure Architecture Center इसे बनाए रखता है।
- टिकाऊ workflow engines जैसे Azure Durable Functions, AWS Step Functions, और Temporal वही भूमिकाएँ पैकेज करते हैं: प्रगति का एक टिकाऊ रिकॉर्ड, चरण समय-सीमाओं के लिए timers, स्वचालित पुनःप्रयास, और क्षतिपूर्ति के लिए hooks।
- एर्लांग/OTP supervisors supervisor विचार को प्रक्रियाओं पर लागू करते हैं: एक supervisor workers पर नज़र रखता है और नीति से उन्हें restart करता है, जैसा जो आर्मस्ट्रॉन्ग के विश्वसनीय सिस्टमों पर काम में वर्णित है।

## संबंधित पैटर्न

- [सागा](../सागा/): वह ट्रांज़ैक्शन मॉडल जिसे यह पैटर्न अक्सर लागू करता है; शेड्यूलर एजेंट सुपरवाइज़र एक saga चलाने और उबारने का एक ठोस, orchestrated तरीक़ा है।
- [कम्पेन्सेटिंग ट्रांज़ैक्शन](../कम्पेन्सेटिंग-ट्रांज़ैक्शन/): जब एक task को पलटना हो तो scheduler जो चलाता है।
- [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/): केंद्रीय स्टेट के साथ कई चरणों से route करने का एक messaging पैटर्न; इसमें अलग supervisor भूमिका नहीं।
- [ऑर्केस्ट्रेशन](../ऑर्केस्ट्रेशन/): एक केंद्रीय समन्वयक की सामान्य शैली; यह पैटर्न स्पष्ट विफलता पहचान और पुनर्प्राप्ति जोड़ता है।
- [लीडर चुनाव](../लीडर-चुनाव/): सुनिश्चित करता है कि केवल एक supervisor instance एक दिए task को उबारे।
- [रीट्राई](../रीट्राई/): तेज़, कॉल-के-भीतर पुनःप्रयास संभालता है; supervisor एक प्रक्रिया के हार मानने या मरने के बाद धीमे, बाहरी पुनःप्रयास संभालता है।
- [सुपरवाइज़र ट्री](../सुपरवाइज़र-ट्री/): एक पदानुक्रम में crashed प्रक्रियाओं को restart करता है; यह पैटर्न प्रक्रियाओं के बजाय बिज़नेस tasks की निगरानी करता है।
- [लीज़](../लीज़/): एक task रिकॉर्ड का समय-बद्ध स्वामित्व, ताकि एक crashed स्वामी का काम सुरक्षित रूप से लिया जा सके।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Scheduler Agent Supervisor pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/scheduler-agent-supervisor>
- Alex Homer, John Sharp, Larry Brader, Masashi Narumoto, और Trent Swanson, *Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*, Microsoft patterns & practices, 2014। <https://learn.microsoft.com/en-us/previous-versions/msp-n-p/dn568099(v=pandp.10)>
- Microsoft, “Compensating Transaction pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/compensating-transaction>
- Microsoft, “Leader Election pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/leader-election>
- Hector Garcia-Molina और Kenneth Salem, “Sagas”, *Proceedings of the 1987 ACM SIGMOD International Conference on Management of Data*, ACM, 1987। <https://doi.org/10.1145/38713.38742>
- Gregor Hohpe और Bobby Woolf, “Process Manager”, *Enterprise Integration Patterns* में, Addison-Wesley, 2003। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ProcessManager.html>
- Chris Richardson, “Pattern: Saga”, microservices.io। <https://microservices.io/patterns/data/saga.html>
- Joe Armstrong, *Making Reliable Distributed Systems in the Presence of Software Errors*, PhD थीसिस, Royal Institute of Technology (KTH), Stockholm, 2003।
- Erlang/OTP दस्तावेज़ीकरण, “Supervisor Behaviour”। <https://www.erlang.org/doc/system/sup_princ.html>
