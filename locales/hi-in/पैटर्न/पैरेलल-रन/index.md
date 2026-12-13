---
title: पैरेलल रन
slug: पैरेलल-रन
category: microservices
kind: pattern
summary: पुराने और नए कार्यान्वयनों को वास्तविक production requests पर साथ-साथ चलाएँ, पुराना परिणाम देते रहें, और बदलने से पहले नए के सही होने को सिद्ध करने के लिए दोनों की तुलना करें।
aliases:
  - पैरेलल रन
  - समानांतर संचालन
  - छाया तुलना
  - साइंटिस्ट प्रयोग
  - Parallel Run
  - Shadow Comparison
  - Scientist Experiment
tags:
  - migration
  - testing-in-production
  - verification
  - microservices
  - refactoring
related:
  - ब्रांच-बाय-एब्स्ट्रैक्शन
  - स्ट्रैंगलर-फ़िग-एप्लिकेशन
  - ट्रैफ़िक-मिररिंग
  - डार्क-लॉन्च
  - कैनरी-रिलीज़
  - फ़ीचर-टॉगल
  - कैरेक्टराइज़ेशन-टेस्ट
  - a-b-टेस्टिंग
---
# पैरेलल रन

## सारांश

एक समानांतर संचालन वही वास्तविक इनपुट मौजूदा कार्यान्वयन और उसके प्रतिस्थापन दोनों को भेजता है, कॉलर को मौजूदा कार्यान्वयन का उत्तर लौटाता है, और दर्ज करता है कि क्या दोनों उत्तर सहमत हैं। आप सीखते हैं कि नया कोड वास्तविक production ट्रैफ़िक पर, उसके सारे विचित्र डेटा और किनारे के मामलों के साथ, कैसे व्यवहार करता है, जबकि उपयोगकर्ताओं को कोई बदलाव नहीं दिखता। एक बार बेमेल दिखना बंद होने पर, आप आशा के बजाय प्रमाण के साथ बदलते हैं।

## अन्य नाम

छाया तुलना (shadow comparison)। गिटहब की साइंटिस्ट library एक समानांतर संचालन को एक “प्रयोग” (experiment) कहती है, पुराने कोड को “नियंत्रण” (control) और नए कोड को “उम्मीदवार” (candidate) के रूप में, और वह शब्दावली व्यापक रूप से फैली है। विचार microservices से कहीं पुराना है: लेखाकारों और सूचना-प्रणाली टीमों ने payroll या ledger सिस्टम बदलते समय लंबे समय से [parallel running](https://en.wikipedia.org/wiki/Parallel_running) का अभ्यास किया है।

## उद्देश्य

सत्यापित करें कि एक नया कार्यान्वयन वास्तविक production स्थितियों के तहत, किसी उपयोगकर्ता के उस पर निर्भर होने से पहले, उसी परिणाम (या स्वीकार्य रूप से अलग परिणाम) उत्पन्न करता है जो वह कार्यान्वयन करता है जिसे वह बदलता है।

## समस्या

आपका invoicing लॉजिक एक दस साल पुराने monolith में रहता है। यह line totals, छूट, बीच-चक्र plan बदलावों के लिए अनुपातन, credits, और rounding की गणना करता है। आप इसे एक नई billing सर्विस में ले जा रहे हैं। नए कोड में अच्छे unit tests हैं, और वे tests पास होते हैं। आप फिर भी उस पर भरोसा नहीं करते।

कारण यह है कि पुराना कोड उन निर्णयों के एक दशक को encode करता है जिन्हें किसी ने नहीं लिखा। एक क्षेत्र के एक ग्राहक को 2017 के एक bug fix से एक rounding नियम मिलता है। एक अधिग्रहित कंपनी से migrate हुए खाते ऐसे प्रारूप में discount codes रखते हैं जिसे नई सर्विस ने कभी नहीं देखा। लीप-दिवस अनुपातन एक ऐसे तरीक़े से व्यवहार करते हैं जिस पर वित्त टीम निर्भर है। आपका test suite उन मामलों को कवर करता है जिनके बारे में आपने सोचा; production उन मामलों को रखता है जिनके बारे में आपने नहीं सोचा। जैसा गिटहब के engineers ने अपना permissions सिस्टम फिर से लिखते समय कहा, समय के साथ दोषपूर्ण software दोषपूर्ण डेटा उत्पन्न करता है, और साफ़ fixtures पर बने tests उसका परीक्षण नहीं करेंगे।

नई सर्विस को ग्राहकों के एक छोटे हिस्से के लिए चालू करना, जैसा एक [कैनरी रिलीज़](../कैनरी-रिलीज़/) करेगा, का मतलब है कि आपको पता चलने से पहले कुछ वास्तविक invoices ग़लत होंगे। invoices के लिए, एक ग़लत उत्तर एक support ticket, एक refund, या एक अनुपालन समस्या है। आपको किसी के उन्हें प्राप्त किए बिना वास्तविक डेटा पर नई सर्विस के उत्तर देखने हैं।

## संदर्भ और प्रभावी कारक

- **सहीपन rollout की गति से अधिक मायने रखता है।** पैसा, अनुमतियाँ, और अनुपालन गणनाएँ “अधिकतर सही” नहीं हो सकतीं।
- **tests वास्तविकता को कवर नहीं कर सकते।** legacy व्यवहार वास्तविक विनिर्देश है, और कोई उसे सूचीबद्ध नहीं कर सकता।
- **production डेटा अव्यवस्थित है।** वास्तविक इनपुट में ऐतिहासिक विसंगतियाँ हैं जिन्हें कोई fixture पुनरुत्पादित नहीं करता।
- **उपयोगकर्ताओं को पता नहीं चलना चाहिए।** सत्यापन के दौरान नए कोड से latency, त्रुटियाँ, और दुष्प्रभाव उन तक नहीं पहुँचने चाहिए।
- **सब कुछ दो बार चलाने में क्षमता लगती है।** हर request के लिए काम दोगुना करना अवहनीय हो सकता है।
- **कुछ अंतर अपेक्षित हैं।** timestamps, उत्पन्न पहचानकर्ता, और सुधारे गए bugs भिन्न होंगे, और तुलना को वास्तविक दोषों को छिपाए बिना उन्हें सहन करना होगा।

## समाधान

एक ही इनपुट के लिए दोनों कार्यान्वयनों को कॉल करें। पुराने कार्यान्वयन को सत्य का स्रोत मानें: उसका परिणाम वह है जो आप लौटाते हैं, और उसकी त्रुटियाँ वे हैं जो आप उठाते हैं। नए कार्यान्वयन को साथ-साथ चलाएँ, उसकी फेंकी हर चीज़ पकड़ें, उसे एक सख़्त समय बजट दें, और उसके परिणाम की पुराने से तुलना करें। परिणाम (मेल, बेमेल, उम्मीदवार त्रुटि, उम्मीदवार timeout) को जाँच के लिए पर्याप्त context के साथ प्रकाशित करें।

प्रतिभागी हैं:

- **कॉलर**: वह कोड जिसे एक परिणाम चाहिए। यह केवल नियंत्रण परिणाम देखता है।
- **नियंत्रण**: मौजूदा, विश्वसनीय कार्यान्वयन।
- **उम्मीदवार**: मूल्यांकनाधीन नया कार्यान्वयन। इसका परिणाम कभी नहीं लौटाया जाता, और इसकी विफलताएँ कभी नहीं फैलतीं।
- **तुलनाकर्ता**: तय करता है कि क्या दो परिणाम समतुल्य हैं। यह उन fields को सामान्यीकृत या अनदेखा करता है जिनके भिन्न होने की अपेक्षा है, और जब वे मेल नहीं खाते तो ठीक-ठीक रिपोर्ट करता है कि क्या भिन्न है।
- **रिपोर्टर**: परिणाम, समय, और बेमेल विवरण दर्ज करता है, आमतौर पर metrics और नमूना logs के रूप में।
- **नमूनाकर्ता**: तय करता है कि कौन से requests समानांतर में चलाए जाते हैं, ताकि अतिरिक्त भार बजट के भीतर रहे।

अधिकांश समानांतर संचालन एक [ब्रांच बाय एब्स्ट्रैक्शन](../ब्रांच-बाय-एब्स्ट्रैक्शन/) seam के पीछे रहते हैं: abstraction पहले से आपको एक स्थान देता है जहाँ दोनों कार्यान्वयन कॉल किए जा सकते हैं, और समानांतर संचालन उसी interface का एक तीसरा कार्यान्वयन है जो दूसरे दो को लपेटता है। न्यूमैन उस संयोजन को “verify branch by abstraction” कहते हैं।

समानांतर संचालन अक्सर catalog में पड़ोसियों से भ्रमित होता है। [ट्रैफ़िक मिररिंग](../ट्रैफ़िक-मिररिंग/) infrastructure स्तर पर requests को एक दूसरी तैनाती पर कॉपी करता है और responses को त्याग देता है; यह एक उम्मीदवार को भर सकता है, लेकिन अपने आप कुछ तुलना नहीं करता। एक [डार्क लॉन्च](../डार्क-लॉन्च/) नई कार्यक्षमता को उपयोगकर्ताओं से छिपाते हुए production में चलाता है, आमतौर पर एक पुराने कार्यान्वयन के साथ समतुल्यता सिद्ध करने के बजाय भार परखने के लिए। एक [कैनरी रिलीज़](../कैनरी-रिलीज़/) उपयोगकर्ताओं के एक उपसमूह को नए version के वास्तविक उत्तर देता है। [A/B टेस्टिंग](../a-b-टेस्टिंग/) बिज़नेस परिणामों की तुलना के लिए जान-बूझकर अलग व्यवहार देता है। समानांतर संचालन वह है जिसका उद्देश्य समान इनपुट पर दो कार्यान्वयनों के उत्तरों की तुलना करना है जबकि उपयोगकर्ता केवल पुराना देखते हैं।

## संरचना

```mermaid
sequenceDiagram
    participant Caller
    participant Run as ParallelRun
    participant Control as Legacy invoicing
    participant Candidate as Billing service
    participant Reporter
    Caller->>Run: calculateInvoice(account, period)
    par
        Run->>Control: calculate
        Control-->>Run: control result
    and
        Run->>Candidate: calculate (with timeout)
        Candidate-->>Run: candidate result or error
    end
    Run-->>Caller: control result
    Run->>Reporter: match, mismatch, error, or timeout
```

कॉलर एक invoice माँगता है। समानांतर संचालन दोनों कार्यान्वयन एक साथ शुरू करता है, इसलिए उम्मीदवार कोई latency नहीं जोड़ता जब तक वह दोनों में धीमा न हो, और तब भी नियंत्रण परिणाम तैयार होते ही लौटाया जाता है। तुलना और रिपोर्ट कॉलर के पथ से बाहर होती हैं। कॉलर नहीं बता सकता कि एक प्रयोग हुआ।

## उदाहरण

नीचे का सामान्य प्रयोग runner नियंत्रण को आधिकारिक मानता है, उम्मीदवार को एक timeout और एक `try`/`catch` के पीछे अलग करता है, ट्रैफ़िक का नमूना लेता है, और asynchronously रिपोर्ट करता है।

```typescript
// experiments/parallel-run.ts
export type Outcome =
  | { kind: "match" }
  | { kind: "mismatch"; differences: string[] }
  | { kind: "candidate-error"; message: string }
  | { kind: "candidate-timeout" }
  | { kind: "control-error" };

export interface ExperimentReport {
  experiment: string;
  outcome: Outcome;
  controlMs: number;
  candidateMs: number | null;
  context: Record<string, string>;
}

export interface ParallelRunOptions<TInput, TResult> {
  name: string;
  control: (input: TInput) => Promise<TResult>;
  candidate: (input: TInput, signal: AbortSignal) => Promise<TResult>;
  compare: (control: TResult, candidate: TResult) => string[]; // empty means equivalent
  context: (input: TInput) => Record<string, string>;
  report: (report: ExperimentReport) => void;
  sampleRate: number;        // 0..1
  candidateTimeoutMs: number;
  random?: () => number;     // injectable for tests
}

type CandidateResult<T> =
  | { ok: true; value: T; ms: number }
  | { ok: false; timedOut: boolean; message: string; ms: number };

export class ParallelRun<TInput, TResult> {
  constructor(private readonly options: ParallelRunOptions<TInput, TResult>) {}

  async run(input: TInput): Promise<TResult> {
    const random = this.options.random ?? Math.random;
    if (random() >= this.options.sampleRate) return this.options.control(input);

    const candidate = this.runCandidate(input); // never rejects
    const started = performance.now();
    try {
      const controlResult = await this.options.control(input);
      const controlMs = performance.now() - started;
      void candidate.then((c) => this.publish(input, controlResult, controlMs, c));
      return controlResult;
    } catch (error) {
      void candidate.then((c) =>
        this.send(input, { kind: "control-error" }, performance.now() - started, c.ms),
      );
      throw error; // the control's failure is the caller's failure, exactly as before
    }
  }

  private async runCandidate(input: TInput): Promise<CandidateResult<TResult>> {
    const started = performance.now();
    const signal = AbortSignal.timeout(this.options.candidateTimeoutMs);
    try {
      const value = await this.options.candidate(input, signal);
      return { ok: true, value, ms: performance.now() - started };
    } catch (error) {
      return {
        ok: false,
        timedOut: signal.aborted,
        message: error instanceof Error ? error.message : String(error),
        ms: performance.now() - started,
      };
    }
  }

  private publish(input: TInput, control: TResult, controlMs: number, c: CandidateResult<TResult>): void {
    let outcome: Outcome;
    if (!c.ok) {
      outcome = c.timedOut ? { kind: "candidate-timeout" } : { kind: "candidate-error", message: c.message };
    } else {
      try {
        const differences = this.options.compare(control, c.value);
        outcome = differences.length === 0 ? { kind: "match" } : { kind: "mismatch", differences };
      } catch (error) {
        outcome = { kind: "candidate-error", message: `comparator failed: ${String(error)}` };
      }
    }
    this.send(input, outcome, controlMs, c.ms);
  }

  private send(input: TInput, outcome: Outcome, controlMs: number, candidateMs: number | null): void {
    try {
      this.options.report({
        experiment: this.options.name,
        outcome,
        controlMs,
        candidateMs,
        context: this.options.context(input),
      });
    } catch {
      // Reporting must never affect the caller.
    }
  }
}
```

यहाँ यह invoicing में जुड़ा है। तुलनाकर्ता उन fields को अनदेखा करता है जिनके भिन्न होने की अपेक्षा है (उत्पन्न invoice IDs, timestamps) और पैसे की तुलना integer cents में करता है ताकि floating-point शोर झूठे बेमेल उत्पन्न न कर सके।

```typescript
// billing/invoice-experiment.ts
import { ParallelRun } from "../experiments/parallel-run.js";

interface InvoiceRequest { accountId: string; periodStart: string; periodEnd: string }
interface InvoiceLine { code: string; description: string; amountCents: number }
interface Invoice {
  invoiceId: string;
  generatedAt: string;
  currency: string;
  lines: InvoiceLine[];
  totalCents: number;
}

function compareInvoices(control: Invoice, candidate: Invoice): string[] {
  const differences: string[] = [];
  if (control.currency !== candidate.currency) {
    differences.push(`currency: ${control.currency} vs ${candidate.currency}`);
  }
  if (control.totalCents !== candidate.totalCents) {
    differences.push(`totalCents: ${control.totalCents} vs ${candidate.totalCents}`);
  }
  const byCode = new Map(candidate.lines.map((l) => [l.code, l]));
  for (const line of control.lines) {
    const other = byCode.get(line.code);
    if (!other) differences.push(`line ${line.code}: missing in candidate`);
    else if (other.amountCents !== line.amountCents) {
      differences.push(`line ${line.code}: ${line.amountCents} vs ${other.amountCents}`);
    }
    byCode.delete(line.code);
  }
  for (const extra of byCode.keys()) differences.push(`line ${extra}: only in candidate`);
  return differences; // invoiceId, generatedAt, and descriptions are deliberately ignored
}

const invoiceExperiment = new ParallelRun<InvoiceRequest, Invoice>({
  name: "invoice-calculation-v2",
  control: (req) => legacyInvoicing.calculate(req),
  candidate: async (req, signal) => {
    const response = await fetch("http://billing.internal/v1/invoices/preview", {
      method: "POST", // a preview endpoint: computes, persists nothing
      headers: { "content-type": "application/json" },
      body: JSON.stringify(req),
      signal,
    });
    if (!response.ok) throw new Error(`billing preview returned ${response.status}`);
    return (await response.json()) as Invoice;
  },
  compare: compareInvoices,
  context: (req) => ({ accountId: req.accountId, period: `${req.periodStart}..${req.periodEnd}` }),
  report: (r) => {
    metrics.increment(`experiment.${r.experiment}.${r.outcome.kind}`);
    if (r.outcome.kind !== "match") logger.warn("invoice experiment", r);
  },
  sampleRate: 0.25,
  candidateTimeoutMs: 800,
});

export async function calculateInvoice(req: InvoiceRequest): Promise<Invoice> {
  return invoiceExperiment.run(req);
}

declare const legacyInvoicing: { calculate(req: InvoiceRequest): Promise<Invoice> };
declare const metrics: { increment(name: string): void };
declare const logger: { warn(message: string, data: unknown): void };
```

उम्मीदवार एक preview endpoint को कॉल करता है जो एक invoice को सहेजे बिना गणना करता है। यहाँ यह सबसे महत्वपूर्ण डिज़ाइन निर्णय है: अगर उम्मीदवार invoices लिखता या cards से शुल्क लेता, तो प्रयोग ग्राहकों से दो बार शुल्क लेगा। जब बेमेल दर पर्याप्त समय तक शून्य रही हो (मान लें, दो पूरे billing चक्र, ताकि मासिक और वार्षिक दोनों plans दिखें), तो आप `invoiceExperiment.run` को billing सर्विस की सीधी कॉल से बदलते हैं, त्वरित rollback के लिए legacy पथ को एक [फ़ीचर टॉगल](../फ़ीचर-टॉगल/) के पीछे रखते हुए।

## कब उपयोग करें

- आप ऐसा लॉजिक बदल रहे हैं जिसके output की सीधे तुलना की जा सकती है: गणनाएँ, मूल्य निर्धारण, अनुमतियाँ, खोज रैंकिंग, डेटा रूपांतरण, query परिणाम।
- legacy व्यवहार वास्तविक विनिर्देश है और ख़राब तरीक़े से प्रलेखित है।
- production में एक ग़लत उत्तर इतना महँगा है कि आप किसी उपयोगकर्ता के नया परिणाम देखने से पहले प्रमाण चाहते हैं।
- आप उम्मीदवार को दुष्प्रभावों से मुक्त बना सकते हैं, या उसके दुष्प्रभावों को एक हानिरहित गंतव्य पर इंगित कर सकते हैं।
- आपके पास requests के एक नमूने को दो बार चलाने की क्षमता है।

## कब उपयोग न करें

- ऑपरेशन अधिकतर एक दुष्प्रभाव है (एक email भेजना, एक card से शुल्क लेना, एक ऑर्डर प्रकाशित करना) और आप उम्मीदवार के लिए उस प्रभाव को stub या मोड़ नहीं सकते।
- नए कार्यान्वयन का उद्देश्य अलग व्यवहार करना है, उदाहरण के लिए एक पुनःडिज़ाइन किया recommendation एल्गोरिदम। इसके बजाय परिणामों की तुलना के लिए [A/B टेस्टिंग](../a-b-टेस्टिंग/) उपयोग करें।
- परिणाम स्वाभाविक रूप से अनिश्चित हैं (यादृच्छिक नमूना, millisecond से बदलने वाले जीवित मूल्य) और आप उन्हें तुलना के लिए सामान्यीकृत नहीं कर सकते।
- अतिरिक्त भार एक साझा निर्भरता को नुक़सान पहुँचाएगा, जैसे एक डेटाबेस जिसे दोनों कार्यान्वयन भारी रूप से पढ़ते हैं।
- बदलाव छोटा है और tests द्वारा अच्छी तरह कवर है, इसलिए प्रयोग जितना प्रकट करता उससे अधिक लागत लगाएगा।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| वास्तविक production डेटा और वास्तविक किनारे के मामलों पर नए कोड को सत्यापित करता है | काम दो बार चलाता है, भार और लागत जोड़ते हुए |
| सत्यापन के दौरान उपयोगकर्ताओं को व्यवहार में कोई बदलाव नहीं दिखता | अगर अलग न किए गए तो उम्मीदवार में दुष्प्रभाव वास्तविक क्षति कर सकते हैं |
| बदलाव निर्णय के लिए मापने योग्य प्रमाण (बेमेल दर, latency) उत्पन्न करता है | तुलनाकर्ताओं में वास्तविक प्रयास लगता है और वे बहुत अधिक अनदेखा करने पर bugs छिपा सकते हैं |
| अप्रलेखित legacy व्यवहार सामने लाता है जिसे tests ने चूका | दर्ज बेमेल में संवेदनशील डेटा हो सकता है जिसे सुरक्षा चाहिए |
| वास्तविक भार के तहत उम्मीदवार के प्रदर्शन को मापता है | महत्वपूर्ण पथ पर कोड जोड़ता है जिसे स्वयं मज़बूत होना चाहिए |

केंद्रीय तनाव निष्ठा और सुरक्षा के बीच है। उम्मीदवार वास्तविक production पथ (वास्तविक डेटा, वास्तविक निर्भरताएँ, वास्तविक writes) के जितना निकट चलता है, आप उतना अधिक सीखते हैं, और यह उतना अधिक नुक़सान कर सकता है। उम्मीदवार को केवल-पढ़ने वाला या छाया संसाधनों पर इंगित रखकर, नमूना लेकर, और प्रयोग wrapper को इतना रक्षात्मक बनाकर हल करें कि उम्मीदवार में कोई exception, timeout, या रिपोर्टिंग विफलता कभी कॉलर तक न पहुँच सके।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **सत्यापन के दौरान उम्मीदवार का परिणाम कभी न लौटाएँ।** जिस क्षण आप ऐसा करते हैं, आप एक canary चला रहे हैं, समानांतर संचालन नहीं।
- **दुष्प्रभाव अलग करें।** preview या dry-run endpoints उपयोग करें, छाया tables में लिखें, या email जैसे बाहर जाने वाले प्रभावों के लिए एक रिकॉर्डिंग stub डालें। न्यूमैन यह जाँचने के लिए spies उपयोग करने का सुझाव देते हैं कि उम्मीदवार ने सही दुष्प्रभाव उत्पन्न किया होता बिना उसे किए।
- **उम्मीदवार का बजट बनाएँ।** उसे आपकी सर्विस के अपने latency उद्देश्य से छोटा एक timeout दें, और सभी के बजाय requests के एक अंश का नमूना लें।
- **तुलनाकर्ता सावधानी से लिखें।** जो भिन्न होने की अपेक्षा है उसे सामान्यीकृत करें (पहचानकर्ता, timestamps, अक्रमित collections का क्रम) और बाक़ी सबकी सटीक तुलना करें। रिपोर्ट करें कि कौन से fields भिन्न हैं, केवल यह नहीं कि वे भिन्न हैं।
- **बेमेल को श्रेणी से छाँटें।** उन्हें अंतर प्रकार से समूहित करें। अक्सर एक मूल कारण हज़ारों बेमेल समझाता है; कभी-कभी पुराना सिस्टम ग़लत होता है, और वित्त या product मालिक तय करता है कि कौन सा व्यवहार रखना है।
- **निजता का ध्यान रखें।** बेमेल logs में production डेटा होता है। व्यक्तिगत fields का संपादन या tokenize करें, और स्रोत डेटा जैसे ही retention नियम लागू करें।
- **चक्र देखने के लिए पर्याप्त लंबा चलाएँ।** मासिक jobs, तिमाही अंत, और daylight-saving बदलाव तभी दिखते हैं जब प्रयोग उन्हें पार करे।
- **offline प्रकार मौजूद हैं।** batch सिस्टमों के लिए, आप नई pipeline को कल के इनपुट पर चलाकर outputs की तुलना कर सकते हैं, जो latency चिंताओं से पूरी तरह बचता है।

## ज्ञात उपयोग

- गिटहब ने अपना repository permissions कोड फिर से लिखने के लिए साइंटिस्ट (एक Ruby library) बनाई और 2016 में उसे open-source किया। बाद में उसने “Move Fast and Fix Things” में merge-commit निर्माण को libgit2 पर ले जाने के लिए साइंटिस्ट के उपयोग का वर्णन किया।
- साइंटिस्ट को दूसरी भाषाओं में port किया गया है, जिसमें .NET के लिए साइंटिस्ट डॉटनेट शामिल है।
- ट्विटर ने डिफ़ी जारी किया, एक उपकरण जो वही request एक उम्मीदवार और प्राथमिक के दो instances को भेजता है, ताकि वह अंतर रिपोर्ट करने से पहले अनिश्चित शोर को छाँट सके। यह अब ओपन डिफ़ी परियोजना के रूप में बनाए रखा जाता है।
- वित्तीय और payroll सिस्टम रूपांतरणों ने दशकों से समानांतर संचालन उपयोग किया है, पुराने और नए सिस्टमों को साथ-साथ चलाते हुए और पुराने को बंद करने से पहले outputs का मिलान करते हुए।

## संबंधित पैटर्न

- [ब्रांच बाय एब्स्ट्रैक्शन](../ब्रांच-बाय-एब्स्ट्रैक्शन/): वह seam देती है जहाँ एक समानांतर संचालन आमतौर पर रहता है, और वह toggle जो अंतिम बदलाव करता है।
- [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/): कार्यक्षमता को टुकड़े-टुकड़े ले जाता है; एक समानांतर संचालन हर टुकड़े को काटने से पहले सत्यापित करता है।
- [ट्रैफ़िक मिररिंग](../ट्रैफ़िक-मिररिंग/): नेटवर्क परत पर requests दोहराता है और कॉपी का response त्याग देता है; एक उम्मीदवार को भरने के लिए उपयोगी, सहीपन पर मौन।
- [डार्क लॉन्च](../डार्क-लॉन्च/): production में छिपी कार्यक्षमता चलाता है, आमतौर पर समतुल्यता के बजाय क्षमता परखने के लिए।
- [कैनरी रिलीज़](../कैनरी-रिलीज़/): समानांतर संचालन के बाद का चरण, जब उपयोगकर्ताओं का एक हिस्सा नए उत्तर प्राप्त करना शुरू करता है।
- [फ़ीचर टॉगल](../फ़ीचर-टॉगल/): प्रयोग को चालू और बंद करता है और अंतिम बदलाव करता है।
- [कैरेक्टराइज़ेशन टेस्ट](../कैरेक्टराइज़ेशन-टेस्ट/): offline दर्ज उदाहरणों से legacy व्यवहार को पक्का करता है; एक समानांतर संचालन जीवित ट्रैफ़िक के विरुद्ध वही करता है।
- [A/B टेस्टिंग](../a-b-टेस्टिंग/): जान-बूझकर अलग व्यवहार की बिज़नेस परिणाम से तुलना करता है, विपरीत लक्ष्य।

## संदर्भ और आगे पढ़ने के लिए

- Sam Newman, *Monolith to Microservices*, O'Reilly Media, 2019, अध्याय 3 (Parallel Run पैटर्न, और “verify branch by abstraction” प्रकार)। <https://samnewman.io/books/monolith-to-microservices/>
- Jesse Toth, “Scientist: Measure Twice, Cut Once”, The GitHub Blog, 2016। <https://github.blog/2016-02-03-scientist/>
- Vicent Martí, “Move Fast and Fix Things”, The GitHub Blog, 2015। <https://github.blog/2015-12-15-move-fast/>
- GitHub, Scientist source repository और दस्तावेज़ीकरण। <https://github.com/github/scientist>
- Scientist.NET source repository। <https://github.com/scientistproject/Scientist.net>
- Open Diffy source repository। <https://github.com/opendiffy/diffy>
- Martin Fowler, “BranchByAbstraction”, martinfowler.com, 2014। <https://martinfowler.com/bliki/BranchByAbstraction.html>
- Microsoft, “Strangler Fig pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/strangler-fig>
- Wikipedia, “Parallel running”। <https://en.wikipedia.org/wiki/Parallel_running>
