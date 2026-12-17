---
title: التشغيل المتوازي
slug: التشغيل-المتوازي
category: microservices
kind: pattern
summary: شغّل التنفيذين القديم والجديد جنبًا إلى جنب على طلبات إنتاج حقيقية، وواصل تقديم النتيجة القديمة، وقارن الاثنتين لإثبات صحة الجديد قبل أن تحوّل.
aliases:
  - التشغيل المتوازي
  - مقارنة الظل
  - تجربة Scientist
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
  - التفرع-بالتجريد
  - تطبيق-شجرة-التين-الخانقة
  - عكس-حركة-المرور
  - الإطلاق-المظلم
  - إصدار-الكناري
  - مفتاح-الميزة
  - اختبار-التوصيف
  - اختبار-a-b
---
# التشغيل المتوازي

## ملخص

يرسل التشغيل المتوازي المدخل الحقيقي نفسه إلى التنفيذ القائم وبديله كليهما، ويُرجع جواب التنفيذ القائم إلى المستدعي، ويسجّل إن كان الجوابان متفقين. فتتعلم كيف تتصرف الشيفرة الجديدة على حركة إنتاج حقيقية، بكل بياناتها الغريبة وحالاتها الحدية، بينما لا يرى المستخدمون أي تغيير إطلاقًا. وحين تتوقف الفروق عن الظهور، تحوّل بدليل بدلًا من الأمل.

## أسماء أخرى

مقارنة الظل (Shadow comparison). وتسمي مكتبة Scientist من GitHub التشغيل المتوازي الواحد «تجربة»، والشيفرة القديمة «الضابط» والشيفرة الجديدة «المرشح»، وانتشرت تلك المفردات على نطاق واسع. والفكرة أقدم بكثير من الخدمات المصغرة: مارس المحاسبون وفرق نظم المعلومات طويلًا [التشغيل المتوازي](https://en.wikipedia.org/wiki/Parallel_running) عند استبدال أنظمة الرواتب أو دفاتر الأستاذ.

## الغرض

التحقق من أن تنفيذًا جديدًا ينتج النتائج نفسها (أو نتائج مختلفة بشكل مقبول) التي ينتجها التنفيذ الذي يستبدله، تحت ظروف إنتاج حقيقية، قبل أن يعتمد عليه أي مستخدم.

## المشكلة

يعيش منطق الفوترة لديك في متراصّ عمره عشر سنوات. يحسب إجماليات البنود، والخصومات، والتناسب لتغييرات الخطط في منتصف الدورة، والأرصدة الدائنة، والتقريب. وأنت تنقله إلى خدمة فوترة جديدة. وللشيفرة الجديدة اختبارات وحدة جيدة، وتلك الاختبارات تنجح. ولا تزال لا تثق بها.

السبب أن الشيفرة القديمة ترمّز عقدًا من القرارات لم يدوّنها أحد. يحصل عميل في منطقة على قاعدة تقريب من إصلاح علة عام 2017. وتحمل الحسابات المرحّلة من شركة مستحوذ عليها رموز خصم بصيغة لم ترها الخدمة الجديدة قط. وتتصرف تناسبات اليوم الكبيس بطريقة يعتمد عليها فريق المالية. وتغطي مجموعة اختباراتك الحالات التي فكرت فيها؛ ويحمل الإنتاج الحالات التي لم تفكر فيها. وكما قال مهندسو GitHub حين أعادوا كتابة نظام أذوناتهم، البرمجيات المعيبة تنتج مع الزمن بيانات معيبة، والاختبارات المبنية على تجهيزات نظيفة لن تمارسها.

تشغيل الخدمة الجديدة لشريحة صغيرة من العملاء، كما يفعل [إصدار الكناري](../إصدار-الكناري/)، يعني أن بعض الفواتير الحقيقية ستكون خاطئة قبل أن تكتشف. وفي الفواتير، الجواب الخاطئ الواحد تذكرة دعم، أو استرداد، أو مشكلة امتثال. تحتاج رؤية أجوبة الخدمة الجديدة على بيانات حقيقية دون أن يتلقاها أحد.

## السياق والقوى المؤثرة

- **الصحة أهم من سرعة الطرح.** لا يمكن أن تكون حسابات المال، والأذونات، والامتثال «صحيحة في الغالب».
- **لا تستطيع الاختبارات تغطية الواقع.** السلوك القديم هو المواصفة الفعلية، ولا يستطيع أحد تعدادها.
- **بيانات الإنتاج فوضوية.** تتضمن المدخلات الحقيقية شذوذات تاريخية لا يعيد إنتاجها أي تجهيز.
- **يجب ألا يلاحظ المستخدمون.** يجب ألا يبلغهم التأخير، والأخطاء، والآثار الجانبية من الشيفرة الجديدة أثناء التحقق.
- **تشغيل كل شيء مرتين يكلف سعة.** قد يكون مضاعفة العمل لكل طلب غير ميسور.
- **بعض الفروق متوقعة.** ستختلف الطوابع الزمنية، والمعرّفات المولّدة، والعلل المصلحة، ويجب أن تتحملها المقارنة دون إخفاء العيوب الحقيقية.

## الحل

استدعِ التنفيذين للمدخل نفسه. عامل التنفيذ القديم مصدر الحقيقة: نتيجته هي التي تُرجعها، وأخطاؤه هي التي ترفعها. وشغّل التنفيذ الجديد بجانبه، وأمسك كل ما يرميه، وأعطه ميزانية زمنية صارمة، وقارن نتيجته بالقديمة. وانشر النتيجة (تطابق، أو اختلاف، أو خطأ المرشح، أو تجاوز مهلة المرشح) مع سياق كافٍ للتحقيق.

المشاركون:

- **المستدعي**: الشيفرة التي تحتاج نتيجة. لا يرى إلا نتيجة الضابط.
- **الضابط**: التنفيذ القائم الموثوق.
- **المرشح**: التنفيذ الجديد قيد التقييم. لا تُرجع نتيجته أبدًا، ولا تنتشر إخفاقاته أبدًا.
- **المقارِن**: يقرر إن كانت نتيجتان متكافئتين. يطبّع الحقول المتوقع اختلافها أو يتجاهلها، ويبلّغ بدقة عما يختلف حين لا تتطابقان.
- **المبلّغ**: يسجل النتائج، والتوقيتات، وتفاصيل الاختلاف، عادةً مقاييس زائد سجلات عينية.
- **أخّاذ العينات**: يقرر أي الطلبات تُشغّل بالتوازي، حتى يبقى الحمل الإضافي ضمن الميزانية.

تعيش معظم التشغيلات المتوازية خلف درز [التفرع بالتجريد](../التفرع-بالتجريد/): يعطيك التجريد أصلًا مكانًا واحدًا يمكن استدعاء التنفيذين منه، والتشغيل المتوازي تنفيذ ثالث للواجهة نفسها يغلّف الآخرَين. ويسمي Newman هذا الجمع «التفرع بالتجريد المُتحقق».

كثيرًا ما يُخلط التشغيل المتوازي بجيرانه في الفهرس. ينسخ [عكس حركة المرور](../عكس-حركة-المرور/) الطلبات إلى نشر ثانٍ على مستوى البنية التحتية ويتجاهل الاستجابات؛ يستطيع تغذية مرشح، لكنه وحده لا يقارن شيئًا. ويمارس [الإطلاق المظلم](../الإطلاق-المظلم/) وظائف جديدة في الإنتاج مع إخفائها عن المستخدمين، عادةً لاختبار الحمل لا لإثبات التكافؤ مع تنفيذ قديم. ويعطي [إصدار الكناري](../إصدار-الكناري/) الأجوبة الحقيقية للإصدار الجديد لمجموعة فرعية من المستخدمين. ويقدم [اختبار A/B](../اختبار-a-b/) عمدًا سلوكًا مختلفًا لمقارنة نتائج العمل. والتشغيل المتوازي هو الوحيد الذي غرضه مقارنة أجوبة تنفيذين لمدخلات متطابقة بينما لا يرى المستخدمون إلا القديم.

## البنية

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

يطلب المستدعي فاتورة. ويبدأ التشغيل المتوازي التنفيذين دفعة واحدة، فلا يضيف المرشح تأخيرًا ما لم يكن الأبطأ بينهما، وحتى حينها تُرجع نتيجة الضابط فور جاهزيتها. وتحدث المقارنة والتبليغ خارج مسار المستدعي. ولا يستطيع المستدعي معرفة أن تجربة حدثت.

## مثال

يعامل مشغّل التجارب العام أدناه الضابط مرجعًا موثوقًا، ويعزل المرشح خلف مهلة و`try`/`catch`، ويأخذ عينات من الحركة، ويبلّغ لاتزامنيًا.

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

وهنا موصول بالفوترة. يتجاهل المقارِن الحقول المتوقع اختلافها (معرّفات الفواتير المولّدة، والطوابع الزمنية) ويقارن المال بسنتات صحيحة حتى لا تنتج ضوضاء الفاصلة العائمة اختلافات زائفة.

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

يستدعي المرشح نقطة نهاية معاينة تحسب فاتورة دون حفظها. وهذا أهم قرار تصميمي هنا: لو كتب المرشح فواتير أو خصم بطاقات، لفوترت التجربة العملاء مرتين. وحين يبقى معدل الاختلاف صفرًا مدة كافية (لنقل، دورتي فوترة كاملتين، حتى تظهر الخطط الشهرية والسنوية كلتاهما)، تستبدل `invoiceExperiment.run` باستدعاء مباشر لخدمة الفوترة، محتفظًا بالمسار القديم خلف [مفتاح الميزة](../مفتاح-الميزة/) للعودة السريعة.

## متى تستخدمه

- حين تستبدل منطقًا يمكن مقارنة مخرجاته مباشرة: الحسابات، والتسعير، والأذونات، وترتيب البحث، وتحويلات البيانات، ونتائج الاستعلامات.
- حين يكون السلوك القديم المواصفة الحقيقية وموثقًا بشكل رديء.
- حين يكون الجواب الخاطئ في الإنتاج مكلفًا بما يكفي لتريد دليلًا قبل أن يرى أي مستخدم النتيجة الجديدة.
- حين تستطيع جعل المرشح خاليًا من الآثار الجانبية، أو توجيه آثاره الجانبية إلى وجهة غير ضارة.
- حين تملك السعة لتشغيل عينة من الطلبات مرتين.

## متى لا تستخدمه

- حين تكون العملية في معظمها أثرًا جانبيًا (إرسال بريد، أو خصم بطاقة، أو نشر طلب) ولا تستطيع استبدال ذلك الأثر أو إعادة توجيهه للمرشح.
- حين يُقصد أن يتصرف التنفيذ الجديد بشكل مختلف، مثلًا خوارزمية توصيات معاد تصميمها. استخدم [اختبار A/B](../اختبار-a-b/) لمقارنة النتائج بدلًا من ذلك.
- حين تكون النتائج غير حتمية جوهريًا (أخذ عينات عشوائي، وأسعار حية تتغير بالملي ثانية) ولا تستطيع تطبيعها للمقارنة.
- حين سيضر الحمل الإضافي باعتمادية مشتركة، مثل قاعدة بيانات يقرؤها التنفيذان كثيرًا.
- حين يكون التغيير صغيرًا ومغطى جيدًا بالاختبارات، فتكلف التجربة أكثر مما تكشف.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يتحقق من الشيفرة الجديدة على بيانات إنتاج حقيقية وحالات حدية حقيقية | يشغّل العمل مرتين، مضيفًا حملًا وتكلفة |
| لا يرى المستخدمون تغييرًا في السلوك أثناء التحقق | قد تسبب الآثار الجانبية في المرشح ضررًا حقيقيًا إن لم تُعزل |
| ينتج دليلًا قابلًا للقياس (معدل الاختلاف، والتأخير) لقرار التحويل | تتطلب المقارِنات جهدًا حقيقيًا وقد تخفي العلل إن تجاهلت الكثير |
| يكشف السلوك القديم غير الموثق الذي فاتته الاختبارات | قد تحتوي الاختلافات المسجلة بيانات حساسة تحتاج حماية |
| يقيس أداء المرشح تحت حمل حقيقي | يضيف شيفرة على المسار الحرج يجب أن تكون هي نفسها متينة |

التوتر المحوري بين الأمانة والأمان. كلما اقترب تشغيل المرشح من مسار الإنتاج الحقيقي (بيانات حقيقية، واعتماديات حقيقية، وكتابات حقيقية)، تعلمت أكثر، واستطاع أن يؤذي أكثر. احسم ذلك بإبقاء المرشح للقراءة فقط أو موجهًا إلى موارد ظل، وبأخذ العينات، وبجعل غلاف التجربة دفاعيًا جدًا بحيث لا يستطيع أي استثناء، أو تجاوز مهلة، أو إخفاق تبليغ في المرشح أن يبلغ المستدعي أبدًا.

## ملاحظات التنفيذ

- **لا تُرجع نتيجة المرشح أبدًا** أثناء التحقق. فلحظة تفعل، تكون تشغّل كناريًا، لا تشغيلًا متوازيًا.
- **اعزل الآثار الجانبية.** استخدم نقاط نهاية معاينة أو تشغيل جاف، أو اكتب إلى جداول ظل، أو احقن بديلًا مسجِّلًا للآثار الصادرة مثل البريد. ويقترح Newman استخدام الجواسيس للتحقق من أن المرشح كان سينتج الأثر الجانبي الصحيح دون أدائه.
- **ضع ميزانية للمرشح.** أعطه مهلة أقصر من هدف التأخير لخدمتك، وخذ عينة من الطلبات بدلًا منها كلها.
- **اكتب المقارِن بعناية.** طبّع ما يُتوقع اختلافه (المعرّفات، والطوابع الزمنية، وترتيب المجموعات غير المرتبة) وقارن كل ما عداه بدقة. وبلّغ أي الحقول تختلف، لا مجرد أنها تختلف.
- **فرز الاختلافات بحسب الفئة.** جمّعها بحسب نوع الفرق. كثيرًا ما يفسر سبب جذري واحد آلاف الاختلافات؛ وأحيانًا يكون النظام القديم هو المخطئ، ويقرر مالك المالية أو المنتج أي سلوك يُحتفظ به.
- **انتبه للخصوصية.** تحتوي سجلات الاختلاف بيانات إنتاج. نقّح الحقول الشخصية أو رمّزها، وطبّق قواعد الاستبقاء نفسها للبيانات المصدر.
- **شغّل مدة كافية لرؤية الدورات.** لا تظهر الأعمال الشهرية، ونهايات الأرباع، وتغييرات التوقيت الصيفي إلا إن امتدت التجربة عبرها.
- **توجد متغيرات غير متصلة.** في الأنظمة الدفعية، تستطيع تشغيل خط الإنتاج الجديد على مدخلات الأمس ومقارنة المخرجات، ما يتجنب شواغل التأخير كليًا.

## استخدامات معروفة

- بنت GitHub مكتبة Scientist (مكتبة Ruby) لإعادة كتابة شيفرة أذونات المستودعات لديها وفتحت مصدرها عام 2016. ثم وصفت لاحقًا استخدام Scientist لنقل إنشاء إيداعات الدمج إلى libgit2 في «Move Fast and Fix Things».
- نُقلت Scientist إلى لغات أخرى، منها Scientist.NET لـ.NET.
- أصدرت Twitter أداة Diffy، التي ترسل الطلب نفسه إلى مرشح وإلى نسختين من الأساسي، حتى تستطيع ترشيح الضوضاء غير الحتمية قبل التبليغ عن الفروق. وتُصان الآن مشروعَ Open Diffy.
- استخدمت تحويلات الأنظمة المالية وأنظمة الرواتب التشغيل المتوازي لعقود، بتشغيل النظامين القديم والجديد جنبًا إلى جنب وتسوية المخرجات قبل إيقاف القديم.

## أنماط ذات صلة

- [التفرع بالتجريد](../التفرع-بالتجريد/): يوفر الدرز الذي يعيش فيه التشغيل المتوازي عادةً، ومفتاح التبديل الذي يؤدي التحويل النهائي.
- [تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/): ينقل الوظائف قطعة قطعة؛ ويتحقق التشغيل المتوازي من كل قطعة قبل قطعها.
- [عكس حركة المرور](../عكس-حركة-المرور/): يكرر الطلبات على طبقة الشبكة ويتجاهل استجابة النسخة؛ مفيد لتغذية مرشح، صامت بشأن الصحة.
- [الإطلاق المظلم](../الإطلاق-المظلم/): يمارس وظائف مخفية في الإنتاج، عادةً لاختبار السعة لا التكافؤ.
- [إصدار الكناري](../إصدار-الكناري/): الخطوة بعد التشغيل المتوازي، حين تبدأ شريحة من المستخدمين تلقي الأجوبة الجديدة.
- [مفتاح الميزة](../مفتاح-الميزة/): يشغّل التجربة ويوقفها ويؤدي التحويل النهائي.
- [اختبار التوصيف](../اختبار-التوصيف/): يثبّت السلوك القديم بأمثلة مسجلة دون اتصال؛ ويفعل التشغيل المتوازي الشيء نفسه مقابل حركة حية.
- [اختبار A/B](../اختبار-a-b/): يقارن سلوكًا مختلفًا عمدًا بنتائج العمل، الهدف المعاكس.

## المراجع وقراءات إضافية

- Sam Newman، *Monolith to Microservices*، O'Reilly Media، 2019، الفصل 3 (نمط التشغيل المتوازي، ومتغير «verify branch by abstraction»). <https://samnewman.io/books/monolith-to-microservices/>
- Jesse Toth، «Scientist: Measure Twice, Cut Once»، The GitHub Blog، 2016. <https://github.blog/2016-02-03-scientist/>
- Vicent Martí، «Move Fast and Fix Things»، The GitHub Blog، 2015. <https://github.blog/2015-12-15-move-fast/>
- GitHub، مستودع مصدر Scientist وتوثيقه. <https://github.com/github/scientist>
- مستودع مصدر Scientist.NET. <https://github.com/scientistproject/Scientist.net>
- مستودع مصدر Open Diffy. <https://github.com/opendiffy/diffy>
- Martin Fowler، «BranchByAbstraction»، martinfowler.com، 2014. <https://martinfowler.com/bliki/BranchByAbstraction.html>
- Microsoft، «Strangler Fig pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/strangler-fig>
- ويكيبيديا، «Parallel running». <https://en.wikipedia.org/wiki/Parallel_running>
