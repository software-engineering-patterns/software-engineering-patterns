---
title: التحقق من المدخلات
slug: التحقق-من-المدخلات
category: security
kind: pattern
summary: افحص كل قطعة بيانات تعبر حد ثقة مقابل وصف إيجابي صارم لما هو مسموح، وارفض أي شيء آخر قبل أن يتصرف كودك بناءً عليه.
aliases:
  - التحقق من المدخلات
  - التحقق بقائمة السماح
  - التحقق من البيانات
  - Input Validation
  - Allowlist Validation
  - Data Validation
tags:
  - injection
  - owasp
  - trust-boundary
  - robustness
related:
  - حلّل-لا-تتحقق
  - ترميز-المخرجات
  - الاستعلام-ذو-المعاملات
  - الدفاع-المتعمق
  - الإعدادات-الافتراضية-الآمنة-عند-الفشل
  - الوساطة-الكاملة
  - كائن-القيمة
  - قناة-الرسائل-غير-الصالحة
---
# التحقق من المدخلات

## ملخص

يفحص التحقق من المدخلات البيانات عند النقطة التي تدخل فيها نظامك (طلب HTTP، أو رسالة من طابور، أو رفع ملف، أو خطاف ويب) مقابل وصف دقيق لما هو مقبول: النوع، والطول، والنطاق، والصيغة، والقيم المسموحة. ويُرفض أي شيء لا يطابق قبل أن يراه منطق الأعمال. إنه مرشّح مبكر رخيص يزيل فئات كاملة من العلل والهجمات، لكنه ليس بديلًا عن ترميز المخرجات أو استخدام المعاملات في الاستعلامات.

## أسماء أخرى

التحقق بقائمة السماح (Allowlist Validation، وتقول النصوص الأقدم «whitelist validation»)، والتحقق من البيانات (Data Validation)، والتحقق الإيجابي (Positive Validation).

## الغرض

ضمان ألا تدخل النظام إلا بيانات حسنة التكوين ومعقولة دلاليًا، حتى يستطيع الكود اللاحق الاعتماد على شكلها ويكون للمهاجمين أقل مجال ممكن لتهريب قيم غير متوقعة.

## المشكلة

تخيّل واجهة برمجية للطلبات في متجر إلكتروني. تقبل نقطة النهاية JSON برمز منتج (SKU)، وكمية، وبلد شحن، ورمز قسيمة، وملاحظة هدية اختيارية. يقرأ التنفيذ الأول `req.body` ويمرر الحقول.

خلال شهر، تحدث أشياء غريبة. يرسل أحدهم كمية `-3`، فيصبح إجمالي الطلب سالبًا، ما يصدر استردادًا إلى بطاقة لم تُخصم قط. ويرسل أحدهم كمية `"10"` سلسلةً نصية، فتسلسل خدمة المخزون بدلًا من أن تجمع. وتملأ ملاحظة هدية بحجم 4 ميغابايت عمود قاعدة بيانات وتبطئ عارض قسيمة التعبئة إلى الزحف. ويتبين أن طلبًا يحمل `"isStaff": true` في جسمه يُنسخ مباشرة إلى سجل الطلب، فيعطي خصم الموظفين؛ وهذه [ثغرة الإسناد الجماعي](https://en.wikipedia.org/wiki/Mass_assignment_vulnerability). ويكسر رمز قسيمة يحتوي علامة اقتباس مفردة سلسلة SQL مبنية يدويًا.

تعيش كل علة في مكان مختلف، وكل إصلاح `if` مبعثرة في عمق كود الأعمال. ولا يستطيع أحد قول ما تقبله الواجهة البرمجية فعلًا، لأن الإجابة «كل ما يصادف أن ينجو».

## السياق والقوى المؤثرة

- **كل حد سطح هجوم.** يمكن أن تحمل الطلبات، والترويسات، وملفات تعريف الارتباط، وسلاسل الاستعلام، والملفات، والرسائل، والاستجابات من واجهات أطراف ثالثة كلها بيانات عدائية أو مشوهة.
- **يريد كود الأعمال الثقة بمدخلاته.** فحص الأنواع والنطاقات في كل دالة يجعل الكود صاخبًا ولا يزال يفوّت حالات.
- **قوائم السماح صارمة؛ وقوائم المنع تسرّب.** سرد ما هو مسموح دقيق. وسرد ما هو ممنوع يفوّت دائمًا ترميزًا، أو متغير يونيكود، أو هجومًا جديدًا.
- **يرتكب المستخدمون أخطاء صادقة.** يجب أن يرفض التحقق البيانات السيئة برسائل يستطيع عميل مشروع التصرف بناءً عليها.
- **تعتمد الصلاحية على المعنى، لا على النحو فقط.** الكمية 999 عدد صحيح صالح وطلب مريب. وتاريخ تسليم في الماضي يُحلل جيدًا ولا معنى له.
- **تُستخدم البيانات في سياقات إخراج كثيرة.** السلسلة الآمنة في SQL ليست بالضرورة آمنة في HTML أو أمر صدفة، فلا يستطيع التحقق وحده ضمان الأمان لاحقًا.

## الحل

عرّف، لكل مدخل، مواصفة إيجابية لما هو مسموح، وافرضها عند حد الثقة قبل أن تبلغ البيانات منطق الأعمال. ارفض ما لا يتوافق؛ ولا تحاول إصلاحه.

يحدث التحقق في طبقتين:

- **يفحص التحقق النحوي** الشكل: النوع الصحيح، وحدود الطول، ومجموعات المحارف، وصيغة مثل تاريخ ISO 8601، والانتماء إلى مجموعة ثابتة (رموز البلدان، ورموز العملات).
- **يفحص التحقق الدلالي** المعنى في السياق: الكمية بين 1 وحد الطلب الواحد، وتاريخ البدء يسبق تاريخ الانتهاء، والقسيمة موجودة ولم تنتهِ، والطلب المشار إليه يخص المستدعي.

المشاركون:

- **حد الثقة**: المكان حيث تدخل البيانات من مصدر أقل ثقة، مثل معالج HTTP، أو مستهلك رسائل، أو مستورد ملفات.
- **المخطط**: الوصف التصريحي الإيجابي للمدخلات المقبولة، بما فيه الحدود والقيم المسموحة.
- **المتحقِّق**: يطبق المخطط، ويجمع كل مخالفة، ويعيد إما قيمة موثوقة ذات نوع أو رفضًا منظمًا.
- **منطق الأعمال**: يتلقى القيمة المتحقق منها فقط ولا يلمس المدخل الخام أبدًا.

مثاليًا لا يكتفي المتحقِّق بقول نعم أو لا، بل يعيد قيمة جديدة بنوع أدق. ولهذه الفكرة مدخلها الخاص، [حلّل، لا تتحقق](../حلّل-لا-تتحقق/): يقرر التحقق هل المدخل مقبول، ويسلّم التحليل المستدعي دليلًا على أنه فُحص.

يقلل التحقق المخاطر، لكنه ليس الدفاع الأساسي ضد [الحقن](https://en.wikipedia.org/wiki/Code_injection). لقب مشروع مثل O'Brien يحتوي علامة اقتباس، ومراجعة منتج مشروعة قد تحتوي أقواسًا زاوية. أبقِ البيانات آمنة حيث تُستخدم: [الاستعلام ذو المعاملات](../الاستعلام-ذو-المعاملات/) لقواعد البيانات و[ترميز المخرجات](../ترميز-المخرجات/) لـHTML والمفسرات الأخرى.

## البنية

```mermaid
flowchart LR
    Client -- raw JSON --> Handler[HTTP handler]
    Handler --> Size{Size and content type OK?}
    Size -- no --> Reject[400 or 413 with problem details]
    Size -- yes --> Syntax{Matches schema?}
    Syntax -- no --> Reject
    Syntax -- yes --> Semantic{Makes sense in context?}
    Semantic -- no --> Reject422[422 with field errors]
    Semantic -- yes --> Domain[Business logic with typed value]
```

تعمل الفحوص الرخيصة أولًا: حجم الطلب ونوع المحتوى، قبل حتى تحليل الجسم. ثم يفحص المخطط البنية ويسقط الحقول المجهولة أو يرفضها. وتعمل الفحوص الدلالية التي تحتاج بحثًا في قاعدة البيانات أخيرًا، على بيانات معروف أنها حسنة التكوين أصلًا. ويتلقى منطق الأعمال كائنًا ذا نوع ولا يتلقى الجسم الخام أبدًا.

## مثال

يتحقق مثال TypeScript هذا من طلب الشراء في المشكلة دون مكتبة، حتى ترى الآليات. وفي قاعدة كود حقيقية ستستخدم على الأرجح مكتبة مخططات، لكن الشكل نفسه.

```typescript
type Issue = { path: string; message: string };
type Result<T> = { ok: true; value: T } | { ok: false; issues: Issue[] };

const COUNTRIES = new Set(["US", "CA", "GB", "DE", "FR", "JP", "AU"]);

export interface OrderRequest {
  readonly sku: string;
  readonly quantity: number;
  readonly shipToCountry: string;
  readonly couponCode?: string;
  readonly giftNote?: string;
}

const ALLOWED_KEYS = new Set(["sku", "quantity", "shipToCountry", "couponCode", "giftNote"]);

export function validateOrderRequest(input: unknown): Result<OrderRequest> {
  const issues: Issue[] = [];
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, issues: [{ path: "", message: "Expected a JSON object" }] };
  }
  const body = input as Record<string, unknown>;

  for (const key of Object.keys(body)) {
    if (!ALLOWED_KEYS.has(key)) issues.push({ path: key, message: "Unknown field" });
  }

  const { sku, quantity, shipToCountry, couponCode, giftNote } = body;

  if (typeof sku !== "string" || !/^[A-Z0-9]{3,12}(-[A-Z0-9]{1,6})?$/.test(sku)) {
    issues.push({ path: "sku", message: "Must be an uppercase SKU like KETTLE-01" });
  }
  if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
    issues.push({ path: "quantity", message: "Must be a whole number from 1 to 50" });
  }
  if (typeof shipToCountry !== "string" || !COUNTRIES.has(shipToCountry)) {
    issues.push({ path: "shipToCountry", message: "Unsupported country code" });
  }
  if (couponCode !== undefined && (typeof couponCode !== "string" || !/^[A-Z0-9]{4,16}$/.test(couponCode))) {
    issues.push({ path: "couponCode", message: "Must be 4 to 16 letters or digits" });
  }
  if (giftNote !== undefined) {
    if (typeof giftNote !== "string") {
      issues.push({ path: "giftNote", message: "Must be text" });
    } else {
      const normalized = giftNote.normalize("NFC");
      // Allow letters, marks, numbers, punctuation, symbols, spaces, and newlines; no control characters.
      if (normalized.length > 280 || !/^[\p{L}\p{M}\p{N}\p{P}\p{S}\p{Zs}\n]*$/u.test(normalized)) {
        issues.push({ path: "giftNote", message: "At most 280 printable characters" });
      }
    }
  }

  if (issues.length > 0) return { ok: false, issues };
  return {
    ok: true,
    value: {
      sku: sku as string,
      quantity: quantity as number,
      shipToCountry: shipToCountry as string,
      ...(couponCode !== undefined && { couponCode: couponCode as string }),
      ...(giftNote !== undefined && { giftNote: (giftNote as string).normalize("NFC") }),
    },
  };
}
```

تحتاج الفحوص الدلالية الكتالوج وجدول القسائم، فتعمل بعد المرور النحوي، على قيمة معروف أنها حسنة التكوين أصلًا:

```typescript
interface Catalog { find(sku: string): Promise<{ sku: string; maxPerOrder: number; shipsTo: string[] } | undefined> }
interface Coupons { find(code: string): Promise<{ code: string; expiresAt: Date } | undefined> }

async function checkSemantics(order: OrderRequest, catalog: Catalog, coupons: Coupons, now = new Date()): Promise<Issue[]> {
  const issues: Issue[] = [];
  const product = await catalog.find(order.sku);
  if (!product) issues.push({ path: "sku", message: "No such product" });
  else {
    if (order.quantity > product.maxPerOrder) issues.push({ path: "quantity", message: `Limit is ${product.maxPerOrder} per order` });
    if (!product.shipsTo.includes(order.shipToCountry)) issues.push({ path: "shipToCountry", message: "Product does not ship there" });
  }
  if (order.couponCode) {
    const coupon = await coupons.find(order.couponCode);
    if (!coupon || coupon.expiresAt <= now) issues.push({ path: "couponCode", message: "Coupon is invalid or expired" });
  }
  return issues;
}

// At the boundary: the handler is the only code that sees the raw body.
async function handleCreateOrder(rawBody: string, deps: { catalog: Catalog; coupons: Coupons; place(o: OrderRequest): Promise<string> }) {
  if (rawBody.length > 16_384) return { status: 413, body: { title: "Request body too large" } };

  let json: unknown;
  try { json = JSON.parse(rawBody); } catch { return { status: 400, body: { title: "Malformed JSON" } }; }

  const parsed = validateOrderRequest(json);
  if (!parsed.ok) return { status: 400, body: { title: "Invalid order", issues: parsed.issues } };

  const semantic = await checkSemantics(parsed.value, deps.catalog, deps.coupons);
  if (semantic.length > 0) return { status: 422, body: { title: "Order cannot be placed", issues: semantic } };

  const orderId = await deps.place(parsed.value); // typed, checked, no extra fields
  return { status: 201, body: { orderId } };
}
```

لاحظ ما لا يفعله المتحقِّق. لا يزيل علامات الاقتباس من رمز القسيمة أو الأقواس الزاوية من ملاحظة الهدية لجعلها «آمنة». يصادف أن نمط القسيمة يستبعد علامات الاقتباس لأن رموز القسائم الحقيقية لا تحتويها أبدًا، وهذه قاعدة أعمال. وقد تحتوي ملاحظة الهدية `<3`، ولا بأس بذلك: سيرمّزها عارض قسيمة التعبئة لـHTML، وستربطها طبقة قاعدة البيانات معاملًا.

## متى تستخدمه

- عند كل حد ثقة: الواجهات البرمجية العامة، ومعالجات النماذج، ومستهلكو الرسائل، ومستوردو الملفات وCSV، ومستقبلو خطافات الويب، وأدوات سطر الأوامر التي تقرأ ملفات المستخدمين.
- على الاستجابات من خدمات الأطراف الثالثة، التي قد يتغير شكلها أو تُخترق.
- حين تغذي القيم عمليات حساسة: المال، والكميات، ومسارات الملفات، وإعادات التوجيه، والمعرّفات المستخدمة في عمليات بحث التفويض.
- حين تكون مجموعة القيم الصالحة معروفة وصغيرة (التعدادات، ورموز البلدان، والعملات). عندها تكون قائمة السماح سهلة ومحكمة معًا.
- حين تريد رسائل خطأ واضحة ومتسقة للعملاء المشروعين وعقدًا موثقًا للواجهة البرمجية.

## متى لا تستخدمه

- دفاعًا وحيدًا ضد حقن SQL، أو البرمجة عبر المواقع، أو حقن الأوامر. استخدم [الاستعلام ذو المعاملات](../الاستعلام-ذو-المعاملات/) و[ترميز المخرجات](../ترميز-المخرجات/) عند نقطة الاستخدام.
- لـ«تعقيم» النص الحر بإزالة المحارف أو تهريبها عند الدخول. ستفسد بيانات مشروعة ولا تزال تفوّت سياقات لم تتوقعها.
- في عمق النطاق على قيم مرت أصلًا بحد وتحمل نوعًا متحققًا منه. تكرار الفحوص نفسها في كل مكان ضجيج؛ استخدم [كائن القيمة](../كائن-القيمة/) أو نوعًا محللًا بدلًا من ذلك.
- بقواعد مفرطة الصرامة على بيانات البشر. رفض الأسماء ذات الفواصل العليا، أو الشرطات، أو الكتابات غير اللاتينية، أو عناوين البريد بعلامات الزائد، يحوّل التحقق إلى علة.
- قائمةَ منع للأنماط السيئة المعروفة. سيجد المهاجمون الترميز الذي لم تدرجه.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يرفض البيانات المشوهة والعدائية قبل أن تبلغ منطق الأعمال | قد تنجرف القواعد عن قواعد الأعمال الحقيقية ما لم تُبقَ قريبة منها |
| يعطي الواجهة البرمجية عقدًا صريحًا موثقًا | ترفض القواعد المفرطة الصرامة مستخدمين مشروعين |
| يقلّص سطح الهجوم للحقن، والفيض، والإسناد الجماعي | يعطي إحساسًا زائفًا بالأمان إن عومل دفاعًا وحيدًا |
| الكود اللاحق أبسط لأنه يستطيع الثقة بالأشكال والنطاقات | قد تحتاج الفحوص الدلالية عمليات بحث في قاعدة البيانات، ما يضيف كمونًا |
| تساعد الأخطاء الواضحة العملاء الصادقين على إصلاح طلباتهم | قد يختلف التحقق المكرر في العميل والخادم |

التوتر المحوري بين الصرامة والتسامح. يحجب المتحقِّق الصارم هجمات وعللًا أكثر، ومستخدمين مشروعين أكثر أيضًا بأسماء، وعناوين، وكتابات غير معتادة. ويُدخل المتحقِّق المتسامح المزيد من العالم الحقيقي والمزيد من الخردة. احسم ذلك بالصرامة في البنية (الأنواع، والأطوال، والتعدادات، والحقول المجهولة) والحذر في النص الحر، حيث تحد الطول ومحارف التحكم لكن تترك المحتوى وشأنه، معتمدًا على دفاعات خاصة بالسياق حيث يُستخدم النص.

## ملاحظات التنفيذ

- **تحقّق على الخادم.** تحسّن الفحوص من جانب العميل تجربة المستخدم ولا تحمي شيئًا، لأن المهاجم يستطيع تخطي العميل كليًا.
- **حدّ الحجم أولًا.** ضع سقفًا لأجسام الطلبات، وأحجام الترويسات، وأطوال المصفوفات، وعمق التداخل قبل التحليل، وإلا أصبحت حمولة ضخمة هجوم حجب خدمة.
- **ارفض الحقول المجهولة** أو أسقطها صراحة. ربط أجسام الطلبات الخام بكائنات النطاق هو كيف يحدث الإسناد الجماعي؛ وتغطيه ورقة غش Mass Assignment من OWASP.
- **طبّع قبل أن تفحص.** طبّق [تطبيع يونيكود](https://en.wikipedia.org/wiki/Unicode_equivalence) (NFC أو NFKC) وفك ترميز النسبة المئوية مرة واحدة بالضبط، ثم تحقّق. والفحص قبل فك الترميز تجاوز كلاسيكي.
- **احذر التعابير النمطية.** ثبّتها بـ`^` و`$`، وتجنب المكممات المتداخلة التي تتيح [حجب الخدمة بالتعابير النمطية](https://en.wikipedia.org/wiki/Regular_expression_denial_of_service) (ReDoS).
- **تحقّق من الملفات المرفوعة بالمحتوى، لا بالاسم.** افحص الحجم، واستشعر النوع الفعلي، وولّد أسماء ملفاتك الخاصة، وخزّن المرفوعات خارج جذر الويب.
- **استخدم مكتبة مخططات للأنظمة الحقيقية.** تعطيك متحققات JSON Schema مثل Ajv، أو المكتبات التي تبدأ بـTypeScript مثل Zod، مخططات تصريحية، وأنواعًا مشتقة منها، وتقارير أخطاء متسقة.
- **وجّه الرسائل السيئة إلى مكان مرئي.** في أنظمة المراسلة، أرسل الرسائل غير الصالحة إلى [قناة الرسائل غير الصالحة](../قناة-الرسائل-غير-الصالحة/) بدلًا من إسقاطها أو إسقاط المستهلك.
- **افشل مغلقًا.** إن رمى متحقِّق استثناءً غير متوقع، فارفض المدخل؛ انظر [الإعدادات الافتراضية الآمنة عند الفشل](../الإعدادات-الافتراضية-الآمنة-عند-الفشل/).

## استخدامات معروفة

- يصف OpenAPI وJSON Schema أجسام الطلبات تصريحيًا، وتتحقق بوابات واجهات برمجية وأطر كثيرة من الطلبات مقابلها تلقائيًا.
- تتحقق مكتبة Ajv من JSON Schema في JavaScript؛ وتفعل Zod وValibot ومكتبات مشابهة الشيء نفسه مع استنتاج أنواع TypeScript.
- يضيف Jakarta Bean Validation (المعروف سابقًا بـJSR 380) تحققًا قائمًا على التوصيفات إلى كائنات Java؛ ويفعل تحقق النماذج في ASP.NET Core الشيء نفسه لـ.NET.
- تتطلب المعاملات القوية في Ruby on Rails أن تسمح المتحكمات بالسمات صراحة، وهو تدبير مضاد مباشر للإسناد الجماعي.
- ظهر CWE-20، «Improper Input Validation»، مرارًا في قائمة MITRE السنوية CWE Top 25 لأخطر نقاط ضعف البرمجيات.

## أنماط ذات صلة

- [حلّل، لا تتحقق](../حلّل-لا-تتحقق/): يحوّل التحقق إلى تحليل يعيد نوعًا أدق، فلا يمكن نسيان الفحص لاحقًا.
- [ترميز المخرجات](../ترميز-المخرجات/): الدفاع المكمّل عند الخروج؛ يضيّق التحقق المدخلات، ويحيّدها الترميز لكل سياق إخراج.
- [الاستعلام ذو المعاملات](../الاستعلام-ذو-المعاملات/): الدفاع الحقيقي ضد حقن SQL، الذي لا يفعل التحقق سوى دعمه.
- [كائن القيمة](../كائن-القيمة/): يحمل البيانات المتحقق منها عبر النطاق فتحدث الفحوص مرة واحدة، عند الإنشاء.
- [الدفاع المتعمق](../الدفاع-المتعمق/): التحقق طبقة واحدة بين عدة، لا الوحيدة أبدًا.
- [الإعدادات الافتراضية الآمنة عند الفشل](../الإعدادات-الافتراضية-الآمنة-عند-الفشل/): ارفض عند الشك، بما في ذلك حين يفشل المتحقِّق نفسه.
- [الوساطة الكاملة](../الوساطة-الكاملة/): كل مسار مدخلات، بما فيه الطوابير الداخلية وأدوات الإدارة، يستحق الفحوص نفسها.
- [قناة الرسائل غير الصالحة](../قناة-الرسائل-غير-الصالحة/): حيث تضع أنظمة المراسلة المدخلات التي تفشل في التحقق.

## المراجع وقراءات إضافية

- OWASP Cheat Sheet Series، «Input Validation Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html>
- OWASP Cheat Sheet Series، «Mass Assignment Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Mass_Assignment_Cheat_Sheet.html>
- OWASP، «A03:2021 Injection»، OWASP Top 10. <https://owasp.org/Top10/A03_2021-Injection/>
- MITRE، «CWE-20: Improper Input Validation»، Common Weakness Enumeration. <https://cwe.mitre.org/data/definitions/20.html>
- Michael Howard وDavid LeBlanc، *Writing Secure Code*، الطبعة الثانية، Microsoft Press، 2003. الفصل 10، «All Input Is Evil!».
- Gary McGraw، *Software Security: Building Security In*، Addison-Wesley، 2006.
- Alexis King، «Parse, don't validate»، 2019. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- ويكيبيديا، «Data validation». <https://en.wikipedia.org/wiki/Data_validation>
