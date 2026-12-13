---
title: بديل الاختبار
slug: بديل-الاختبار
category: testing
kind: pattern
summary: استبدل متعاونًا حقيقيًا للكود قيد الاختبار بكائن بديل مبني للاختبار، حتى تستطيع التحكم في مدخلاته، ورصد مخرجاته، وإبقاء الاختبار سريعًا وحتميًا.
aliases:
  - بديل الاختبار
  - البديل
  - المنتحل
  - Test Double
  - Test stand-in
  - Imposter
tags:
  - unit-testing
  - isolation
  - xunit
  - dependency-injection
related:
  - الكائن-الصوري
  - بديل-الاختبار-الثابت
  - جاسوس-الاختبار
  - الكائن-الوهمي
  - الكائن-المزيّف
  - حقن-التبعيات
  - نقطة-الفصل
  - محاكاة-الخدمات
---
# بديل الاختبار

## ملخص

بديل الاختبار أي كائن يحل محل اعتمادية حقيقية أثناء اختبار، كما يحل البديل في المشاهد الخطرة محل الممثل. صاغ Gerard Meszaros المصطلح مظلةً لخمسة أنواع أكثر تحديدًا: [الكائن الصوري](../الكائن-الصوري/)، و[بديل الاختبار الثابت](../بديل-الاختبار-الثابت/)، و[جاسوس الاختبار](../جاسوس-الاختبار/)، و[الكائن الوهمي](../الكائن-الوهمي/)، و[الكائن المزيّف](../الكائن-المزيّف/). ومعرفة أيها تحتاج، والتصريح بذلك، يجعلان الاختبارات أوضح ويوقفان العادة الشائعة بتسمية كل شيء «mock».

## أسماء أخرى

البديل (Test stand-in)، والمنتحل (imposter). وفي الكلام العادي يقول كثير من المطورين «mock» لكل نوع من البدائل، وتسمي مكتبات كثيرة دوال صنع البدائل `mock` بغض النظر عما يفعله البديل. وذلك الاستخدام الفضفاض هو الالتباس الذي أُنشئت مفردات هذا النمط لإصلاحه.

## الغرض

عزل النظام قيد الاختبار (SUT) عن المتعاونين البطيئين، أو غير الحتميين، أو غير المتاحين، أو الصعب وضعهم في حالة معينة، أو ذوي الآثار الجانبية التي لا تستطيع فحصها، باستبدال كائنات تتحكم فيها كليًا طوال مدة الاختبار.

## المشكلة

تبحث خدمة إعادة تعيين كلمة المرور في متجر عن مستخدم بالبريد الإلكتروني، وتنشئ رمزًا لمرة واحدة، وتحفظه، وترسل رابط إعادة التعيين بالبريد، وتكتب مدخل تدقيق. في الإنتاج، يضرب البحث عن المستخدم قاعدة بيانات، ويمر البريد عبر مزود من طرف ثالث، ويتدفق سجل التدقيق إلى نظام أمني، ويعتمد انتهاء الرمز على الوقت الحالي.

جرّب اختبار ذلك وحدةً بالمتعاونين الحقيقيين. يحتاج كل اختبار قاعدة بيانات مبذورة. ويرسل كل تشغيل بريدًا حقيقيًا، ما يكلف مالًا ويزعج من يملك صندوق بريد الاختبار. وتأكيد الانتهاء متقلب لأن الساعة تتحرك بين الاستدعاء والفحص. ولا تستطيع اختبار «مزود البريد معطل» دون إسقاط المزود. وحين تريد معرفة هل أُرسل بريد، لا شيء لتسأله: يعيد المُرسل الحقيقي `void` وتكون الرسالة قد ذهبت.

ما تحتاجه طريقة لوضع بدائل حيث يقع أولئك المتعاونون: بدائل تجيب عن الأسئلة التي تختارها، وتتذكر ما سُئلت، وتعمل في ميكروثوانٍ.

## السياق والقوى المؤثرة

- **الاعتماديات الحقيقية بطيئة أو غير متاحة.** تجعل قواعد البيانات، والشبكات، والواجهات البرمجية لأطراف ثالثة الاختبارات بطيئة، ومتقلبة، ومعتمدة على البيئات.
- **بعض النتائج غير مرئية.** دالة ترسل بريدًا أو تنشر حدثًا لا تترك شيئًا في النظام قيد الاختبار للتأكيد عليه؛ فالأثر يحدث في متعاون.
- **يصعب إنتاج بعض المدخلات.** يصعب استدراج استجابات الأخطاء، وانتهاء المهل، وبيانات الحالات الحدية من نظام حقيقي عند الطلب.
- **قد تكذب البدائل.** البديل الذي يتصرف بشكل مختلف عن الشيء الحقيقي ينتج اختبارات تنجح بينما يفشل الإنتاج.
- **الاقتران بالتنفيذ مؤلم.** البدائل التي تفحص كل استدعاء داخلي تجعل الاختبارات تفشل عند إعادات هيكلة غير ضارة؛ انظر [الاختبار الهش](../الاختبار-الهش/).
- **يجب أن يقبل النظام قيد الاختبار بديلًا.** لا تستطيع تبديل متعاون إلا إن أعطاك الكود مكانًا لفعل ذلك.

## الحل

أعطِ النظام قيد الاختبار متعاونيه من الخارج، عبر معامل مُنشئ، أو معامل دالة، أو [نقطة الفصل](../نقطة-الفصل/) أخرى، ومرر في الاختبارات كائنات تنفذ الواجهة نفسها لكنها مبنية للاختبار. و[حقن التبعيات](../حقن-التبعيات/) الطريقة المعتادة لإنشاء ذلك الدرز.

ثم اختر نوع البديل حسب ما يحتاجه الاختبار من المتعاون:

- **الكائن الصوري (Dummy Object)**: يُمرر فقط لاستيفاء قائمة معاملات؛ ولا يُستخدم فعلًا أبدًا. وإن استُخدم، ينبغي أن يفشل الاختبار.
- **عقب الاختبار (Test Stub)**: يقدم إجابات معلبة لاستدعاءات النظام قيد الاختبار، للتحكم في *مدخلاته غير المباشرة* (القيم التي يتلقاها من المتعاونين).
- **جاسوس الاختبار (Test Spy)**: يسجل الاستدعاءات التي يتلقاها، حتى يستطيع الاختبار فحص *مخرجات النظام غير المباشرة* (الاستدعاءات التي يوجهها إلى المتعاونين) بعد وقوعها.
- **الكائن المحاكي (Mock Object)**: يُضبط مسبقًا بالاستدعاءات التي ينبغي أن يتلقاها، ويتحقق منها بنفسه، مُفشلًا الاختبار عند استدعاء غير متوقع أو مفقود.
- **الكائن المزيف (Fake Object)**: تنفيذ عامل مبسط، مثل مستودع في الذاكرة، يتصرف كالشيء الحقيقي دون كلفته.

دليل تقريبي: العقب والمزيفات تغذي النظام قيد الاختبار؛ والجواسيس والمحاكيات تراقبه. ويستطيع بديل واحد مكتوب يدويًا لعب عدة أدوار، وكثير من «mocks» المكتبات جواسيس في الحقيقة تستطيع أيضًا أداء دور العقب. وما يهم أن تكون نية الاختبار واضحة.

## البنية

```mermaid
classDiagram
    class PasswordResetService {
        +requestReset(email) Promise~void~
    }
    class Mailer {
        <<interface>>
        +send(message) Promise~void~
    }
    class SmtpMailer {
        +send(message) Promise~void~
    }
    class SpyMailer {
        +sent: EmailMessage[]
        +send(message) Promise~void~
    }
    PasswordResetService --> Mailer : depends on
    Mailer <|.. SmtpMailer : production
    Mailer <|.. SpyMailer : test double
```

يعتمد النظام قيد الاختبار على واجهة، لا على متعاون ملموس. يمرر ربط الإنتاج التنفيذ الحقيقي؛ وتمرر الاختبارات بديلًا. ولأن البديل يستوفي النوع نفسه، لا يستطيع النظام قيد الاختبار التمييز، وهذا بيت القصيد. يُظهر المخطط اعتمادية واحدة؛ وعمليًا تحصل كل اعتمادية للنظام قيد الاختبار على أي نوع من البدائل يحتاجه الاختبار.

## مثال

تعتمد خدمة إعادة تعيين كلمة المرور على خمسة متعاونين، تُمرر كلها عبر المُنشئ:

```typescript
// password-reset.ts
export interface User { id: string; email: string }
export interface ResetToken { value: string; userId: string; expiresAt: Date }
export interface EmailMessage { to: string; subject: string; body: string }

export interface UserDirectory { findByEmail(email: string): Promise<User | undefined> }
export interface TokenStore {
  save(token: ResetToken): Promise<void>;
  find(value: string): Promise<ResetToken | undefined>;
}
export interface Mailer { send(message: EmailMessage): Promise<void> }
export interface AuditLog { record(event: string, details: Record<string, string>): void }
export interface Clock { now(): Date }

export class PasswordResetService {
  constructor(
    private readonly users: UserDirectory,
    private readonly tokens: TokenStore,
    private readonly mailer: Mailer,
    private readonly audit: AuditLog,
    private readonly clock: Clock,
    private readonly newTokenValue: () => string = () => crypto.randomUUID(),
  ) {}

  async requestReset(email: string): Promise<void> {
    const user = await this.users.findByEmail(email.trim().toLowerCase());
    if (!user) return; // never reveal whether an account exists

    const token: ResetToken = {
      value: this.newTokenValue(),
      userId: user.id,
      expiresAt: new Date(this.clock.now().getTime() + 30 * 60_000),
    };
    await this.tokens.save(token);
    await this.mailer.send({
      to: user.email,
      subject: "Reset your password",
      body: `Use this link within 30 minutes: https://shop.example.com/reset?token=${token.value}`,
    });
    this.audit.record("password-reset-requested", { userId: user.id });
  }
}
```

هذا بديل واحد من كل نوع، مكتوب يدويًا حتى تكون الفروق مرئية:

```typescript
// doubles.ts
import assert from "node:assert/strict";
import type { AuditLog, Clock, EmailMessage, Mailer, ResetToken, TokenStore, User, UserDirectory } from "./password-reset.js";

// Dummy: fails loudly if the SUT touches it at all.
export function dummy<T extends object>(name: string): T {
  return new Proxy({} as T, {
    get(_target, property) {
      throw new Error(`Dummy ${name} was used (accessed "${String(property)}")`);
    },
  });
}

// Stubs: canned answers that control the SUT's indirect inputs.
export const stubDirectory = (...users: User[]): UserDirectory => ({
  findByEmail: async (email) => users.find((u) => u.email === email),
});
export const fixedClock = (iso: string): Clock => ({ now: () => new Date(iso) });

// Spy: records what the SUT sent, for assertions afterward.
export class SpyMailer implements Mailer {
  readonly sent: EmailMessage[] = [];
  async send(message: EmailMessage): Promise<void> {
    this.sent.push(message);
  }
}

// Mock: knows what it expects and verifies itself.
type AuditCall = { event: string; details: Record<string, string> };

export class MockAuditLog implements AuditLog {
  private readonly expected: AuditCall[] = [];
  private readonly actual: AuditCall[] = [];
  expect(event: string, details: Record<string, string>): this {
    this.expected.push({ event, details });
    return this;
  }
  record(event: string, details: Record<string, string>): void {
    this.actual.push({ event, details });
  }
  verify(): void {
    assert.deepEqual(this.actual, this.expected, "audit log calls did not match expectations");
  }
}

// Fake: a real, working implementation that is simply in memory.
export class InMemoryTokenStore implements TokenStore {
  private readonly tokens = new Map<string, ResetToken>();
  async save(token: ResetToken): Promise<void> {
    this.tokens.set(token.value, token);
  }
  async find(value: string): Promise<ResetToken | undefined> {
    return this.tokens.get(value);
  }
}
```

والاختبارات التي تستخدمها. يسمّي كل اختبار الدور الذي يلعبه كل بديل بنوعه:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { PasswordResetService, type User } from "./password-reset.js";
import { dummy, fixedClock, InMemoryTokenStore, MockAuditLog, SpyMailer, stubDirectory } from "./doubles.js";

const alice: User = { id: "usr_1", email: "alice@example.com" };

test("a reset request stores a token that expires in 30 minutes", async () => {
  const tokens = new InMemoryTokenStore();
  const service = new PasswordResetService(
    stubDirectory(alice), tokens, new SpyMailer(), { record: () => {} },
    fixedClock("2026-05-04T12:00:00Z"), () => "tok_abc",
  );

  await service.requestReset("Alice@Example.com ");

  const stored = await tokens.find("tok_abc");
  assert.equal(stored?.userId, "usr_1");
  assert.deepEqual(stored?.expiresAt, new Date("2026-05-04T12:30:00Z"));
});

test("a reset request emails the link to the user", async () => {
  const mailer = new SpyMailer();
  const service = new PasswordResetService(
    stubDirectory(alice), new InMemoryTokenStore(), mailer, { record: () => {} },
    fixedClock("2026-05-04T12:00:00Z"), () => "tok_abc",
  );

  await service.requestReset("alice@example.com");

  assert.equal(mailer.sent.length, 1);
  assert.equal(mailer.sent[0]?.to, "alice@example.com");
  assert.match(mailer.sent[0]?.body ?? "", /token=tok_abc/);
});

test("a reset request is audited", async () => {
  const audit = new MockAuditLog().expect("password-reset-requested", { userId: "usr_1" });
  const service = new PasswordResetService(
    stubDirectory(alice), new InMemoryTokenStore(), new SpyMailer(), audit, fixedClock("2026-05-04T12:00:00Z"),
  );

  await service.requestReset("alice@example.com");

  audit.verify();
});

test("an unknown email does nothing at all", async () => {
  const service = new PasswordResetService(
    stubDirectory(), dummy<TokenStore>("tokens"), dummy<Mailer>("mailer"),
    dummy<AuditLog>("audit"), dummy<Clock>("clock"),
  );

  await service.requestReset("mallory@example.com");
});
```

الاختبار الأخير بلا تأكيد ولا يحتاجه: ترمي الكائنات الصورية استثناءً إن حدث أي شيء بعد البحث في الدليل، فيُفحص «لا يفعل شيئًا» بالبناء. وسجلات التدقيق المضمّنة `{ record: () => {} }` في الاختبارين الأولين أبسط عقب ممكن، لا عملية؛ فتلك الاختبارات لا تهتم بالتدقيق.

## متى تستخدمه

- المتعاون الحقيقي بطيء، أو غير حتمي (الساعة، والأرقام العشوائية، والشبكة)، أو مكلف (الواجهات البرمجية المدفوعة، والبريد، والرسائل القصيرة).
- تحتاج مدخلات نادرًا ما ينتجها المتعاون الحقيقي: الأخطاء، وانتهاء المهل، والنتائج الفارغة، والبيانات غير المعتادة.
- السلوك قيد الاختبار تفاعل مع متعاون، مثل إرسال رسالة، ولا طريقة أخرى لرصده.
- المتعاون الحقيقي غير موجود بعد، أو يخص فريقًا آخر، وتريد التطوير مقابل واجهته.
- تريد اختبارات وحدات تعمل في أجزاء من الثانية وفي أي بيئة، قاعدةً لـ[هرم الاختبار](../هرم-الاختبار/).

## متى لا تستخدمه

- المتعاون الحقيقي كائن قيمة أو دالة خالصة سريعة وحتمية. استخدمه؛ فالبديل يضيف كودًا ولا يمكن إلا أن يكون أقل أمانة.
- تختبر التكامل نفسه، مثل استعلامات SQL أو تسلسل HTTP. لا تستطيع البدائل إيجاد علل في الكود الذي تستبدله؛ استخدم بنية تحتية حقيقية، أو حاوية، أو [محاكاة الخدمات](../محاكاة-الخدمات/).
- عند استبدال أنواع لا تملكها (مشغّل قاعدة بيانات، أو عدة تطوير سحابية) على مستوى دقيق. غلّفها في واجهتك الخاصة واستبدل تلك، أو استخدم مزيفًا عند الحد.
- حين يكون كل متعاون تقريبًا في اختبار بديلًا ويؤكد الاختبار على الاستدعاءات الداخلية. الاختبار الآن يفحص شكل التنفيذ وسينكسر عند كل إعادة هيكلة؛ انظر [الاختبار الهش](../الاختبار-الهش/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| اختبارات سريعة، وحتمية، ومستقلة عن البيئة | قد تنجرف البدائل عن السلوك الحقيقي، فتنجح الاختبارات ويفشل الإنتاج |
| تحكم دقيق في المدخلات غير المباشرة، بما فيها الإخفاقات | كود إضافي (أو ضبط مكتبات) للكتابة والصيانة |
| تصبح المخرجات غير المباشرة قابلة للرصد | تقرن البدائل كثيفة التفاعل الاختبارات بتفاصيل التنفيذ |
| يمكن أن يمضي التطوير قبل وجود الاعتماديات | يخفي الإفراط علل التكامل التي لا يكشفها إلا المتعاونون الحقيقيون |
| يدفع التصميم نحو اعتماديات صريحة وواجهات ضيقة | قد يصعب قراءة الاختبارات المليئة بالبدائل |

التوتر المحوري بين العزل والأمانة. كلما استبدلت أكثر، كان الاختبار أسرع وأكثر تركيزًا، وأقل ما يخبرك به عن النظام كما يعمل فعلًا. استخدم البدائل لما هو محرج حقًا (الوقت، والعشوائية، والشبكة، والآثار الجانبية)، وفضّل الكائنات الحقيقية لكل شيء آخر، وادعم البدائل بمجموعة أصغر من اختبارات التكامل أو العقود تفحص أن المتعاونين الحقيقيين يتصرفون كما تفترض البدائل.

## ملاحظات التنفيذ

- **سمِّ البدائل حسب الدور.** تخبر `stubDirectory`، و`SpyMailer`، و`InMemoryTokenStore` القارئ لأي غرض كلٌّ منها. والمتغير المسمى `mockMailer` وهو في الحقيقة جاسوس مضلِّل.
- **فضّل الحالة على التفاعل حين تستطيع.** مخزن رموز مزيف تستطيع الاستعلام منه عادةً اختبار أفضل من محاكٍ يتوقع استدعاء `save` بمعاملات محددة. واحتفظ بالمحاكيات للمخرجات التي لا حالة لها لفحصها.
- **ضع عقبًا للاستعلامات، وتحقق من الأوامر.** باتباع [فصل الأوامر عن الاستعلامات](../فصل-الأوامر-عن-الاستعلامات/)، ضع عقبًا للدوال التي تعيد بيانات ولا تؤكد على عدد مرات استدعائها؛ وتجسس على الدوال التي تسبب آثارًا جانبية أو حاكها.
- **لا تستبدل إلا الأنواع التي تملكها.** نصيحة Freeman وPryce في *Growing Object-Oriented Software, Guided by Tests*: ضع واجهة محوّلك الخاصة أمام الواجهات البرمجية لأطراف ثالثة واستبدل تلك.
- **أبقِ البدائل صادقة.** شغّل مجموعة اختبارات العقد نفسها مقابل المزيف والتنفيذ الحقيقي، أو استخدم [العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/) للخدمات البعيدة.
- **مكتوبة يدويًا أو مصنوعة بمكتبة.** البدائل المكتوبة يدويًا صريحة ومفحوصة الأنواع؛ والمكتبات (`fn` في Jest وVitest، وSinon، وMockito، وMoq، وNSubstitute) توفر الكتابة حين تكثر البدائل. وكلاهما يعمل؛ والمفردات نفسها.
- **احقن الوقت والعشوائية.** معاملات الساعة ومولّد المعرّفات، كما في المثال، تزيل أشيع مصادر التقلب بكلفة تكاد تكون معدومة.

## استخدامات معروفة

- قدم Gerard Meszaros المصطلح والتصنيف الخماسي في *xUnit Test Patterns* (2007)؛ ونشر مدخل Martin Fowler في مدونته «TestDouble» استخدامه.
- يوفر Jest وVitest الدالتين `fn` و`spyOn` للجواسيس والعقب، ومحاكاة الوحدات لاستبدال وحدات كاملة.
- تسمّي مكتبة Sinon.JS بنياتها `spy`، و`stub`، و`mock`، و`fake`، متبعة هذه المفردات عن كثب.
- مكتبات Mockito (Java)، وMoq وNSubstitute (.NET)، و`unittest.mock` (Python) مكتبات صنع بدائل واسعة الاستخدام.
- تُشحن المزيفات في الذاكرة مع أطر كثيرة، مثل مزودي قواعد البيانات في الذاكرة وأنظمة الملفات المزيفة في أدوات الاختبار.

## أنماط ذات صلة

- [الكائن الصوري](../الكائن-الصوري/): بديل يملأ معاملًا ولا يُستخدم أبدًا.
- [بديل الاختبار الثابت](../بديل-الاختبار-الثابت/): بديل يغذي النظام قيد الاختبار بمدخلات غير مباشرة معلبة.
- [جاسوس الاختبار](../جاسوس-الاختبار/): بديل يسجل المخرجات غير المباشرة لتأكيدات لاحقة.
- [الكائن الوهمي](../الكائن-الوهمي/): بديل محمّل مسبقًا بتوقعات يتحقق من استدعاءاته بنفسه.
- [الكائن المزيّف](../الكائن-المزيّف/): بديل بتنفيذ عامل خفيف.
- [حقن التبعيات](../حقن-التبعيات/): الطريقة المعتادة لتدع الاختبار يمرر بديلًا إلى النظام قيد الاختبار.
- [نقطة الفصل](../نقطة-الفصل/): مكان يمكن فيه تغيير السلوك دون تحرير الكود هناك، تتصل به البدائل.
- [محاكاة الخدمات](../محاكاة-الخدمات/): بدائل على مستوى الشبكة، تحل محل خدمات بعيدة كاملة.

## المراجع وقراءات إضافية

- Gerard Meszaros، *xUnit Test Patterns: Refactoring Test Code*، Addison-Wesley، 2007. انظر «Test Double». <http://xunitpatterns.com/Test%20Double.html>
- Martin Fowler، «TestDouble»، martinfowler.com، 2006. <https://martinfowler.com/bliki/TestDouble.html>
- Martin Fowler، «Mocks Aren't Stubs»، martinfowler.com. <https://martinfowler.com/articles/mocksArentStubs.html>
- Steve Freeman وNat Pryce، *Growing Object-Oriented Software, Guided by Tests*، Addison-Wesley، 2009. <http://www.growing-object-oriented-software.com/>
- Vladimir Khorikov، *Unit Testing Principles, Practices, and Patterns*، Manning، 2020. <https://www.manning.com/books/unit-testing>
- Michael Feathers، *Working Effectively with Legacy Code*، Prentice Hall، 2004.
- توثيق Jest، «Mock Functions». <https://jestjs.io/docs/mock-functions>
- ويكيبيديا، «Test double». <https://en.wikipedia.org/wiki/Test_double>
