---
title: قاعدة البيانات المشغولة
slug: قاعدة-البيانات-المشغولة
category: anti-patterns
kind: anti-pattern
summary: تُدفع معالجة التطبيق مثل التنسيق، وبناء النصوص، وقواعد العمل إلى خادم قاعدة البيانات، الذي يصبح الاختناق لأنه أصعب أجزاء النظام توسعًا.
aliases:
  - قاعدة البيانات المشغولة
  - المنطق في قاعدة البيانات
  - قاعدة البيانات المثقلة
  - Busy Database
  - Logic in the database
  - Overloaded database
tags:
  - performance
  - databases
  - scalability
  - cloud
related:
  - الجلب-الزائد
  - مشكلة-استعلامات-n+1
  - الإدخال-والإخراج-الثرثار
  - الواجهة-الأمامية-المشغولة
  - العرض-المجسّد
  - فصل-مسؤولية-الأوامر-والاستعلامات
  - التخزين-المؤقت-الجانبي
  - طبقة-الخدمة
---
# قاعدة البيانات المشغولة

## ملخص

قاعدة البيانات المشغولة قاعدة بيانات تصرف حصة كبيرة من وحدة معالجتها، وذاكرتها، وإدخالها وإخراجها على عمل ليس وصولًا إلى البيانات: تنسيق المخرجات، وبناء الوثائق، وتشغيل قواعد عمل معقدة في الإجراءات المخزنة، أو حساب قيم يستطيع التطبيق حسابها بثمن زهيد. وقاعدة البيانات عادةً أغلى مكونات النظام وأقلها مرونة، مورد مشترك توسّعه رأسيًا لا أفقيًا. وتحميلها بعمل التطبيق يعني أن كل مستخدم ينتظر المكان الوحيد الذي لا يستطيع النمو بسهولة.

## أسماء أخرى

يأتي الاسم والوصف المرجعي من أنماط الأداء المضادة لـMicrosoft للتطبيقات السحابية في Azure Architecture Center. ويسميها الناس أيضًا «المنطق في قاعدة البيانات» أو «قاعدة البيانات خادم تطبيقات». وهي ليست مثل استخدام قاعدة البيانات جيدًا: الترشيح، والربط، والفرز، والتجميع هي بالضبط ما وُجدت قاعدة البيانات له. والنمط المضاد يتعلق بمعالجة لا سبب لوجودها بجانب البيانات.

## الأعراض

- **وحدة معالجة عالية في قاعدة البيانات مع حجم بيانات متواضع.** يقبع خادم قاعدة البيانات عند 80 إلى 100 بالمئة من وحدة المعالجة بينما الجداول صغيرة والاستعلامات تلمس صفوفًا قليلة.
- **استعلامات مكلفة تعيد القليل.** أعلى الاستعلامات حسب وقت المعالجة هي التي تبني النصوص، أو تعرض وثائق XML أو JSON، أو تستدعي دوالًا معرّفة من المستخدم لكل صف، أو تشغّل حلقات إجرائية.
- **خوادم التطبيقات خاملة في الغالب.** تنتظر نسخ الويب والواجهات البرمجية قاعدة البيانات بينما وحدات معالجتها مستخدمة دون طاقتها. وإضافة مزيد من نسخ التطبيق لا تحسّن الإنتاجية وقد تزيدها سوءًا.
- **إنتاجية تبلغ سقفًا.** تتوقف الطلبات في الثانية عن الارتفاع قبل حدود الشبكة أو التطبيق بكثير، ويرتفع زمن الاستجابة بحدة مع التزامن.
- **إجراءات مخزنة بمعرفة عرضية.** تنتج الإجراءات أجزاء HTML، أو نصوص عملات مترجمة، أو ملفات CSV، أو أجسام رسائل بريد.
- **طبقة قاعدة البيانات موسّعة رأسيًا مرارًا.** انتقل الفريق إلى نسخة أكبر أكثر من مرة، وكل ترقية تشتري بضعة أشهر.
- **خنق أو حدود DTU (وحدة معاملات قاعدة البيانات) على قواعد البيانات المُدارة.** تبلّغ قواعد البيانات السحابية عن أخطاء حدود الموارد أو طلبات مخنوقة أثناء الذروات.

## الأسباب

- **«أبقِ المنطق قريبًا من البيانات» مطبقًا على نطاق واسع جدًا.** شُجعت الإجراءات المخزنة يومًا للأداء والأمن، ومُدّت تلك النصيحة أحيانًا لتغطي كل المنطق، بما فيه العرض.
- **تقليل رحلات الذهاب والإياب بالطريقة الخاطئة.** لتجنب [الإدخال والإخراج الثرثار](../الإدخال-والإخراج-الثرثار/) أو [مشكلة استعلامات N+1](../مشكلة-استعلامات-n+1/)، ينقل فريق سير عمل كاملًا إلى إجراء واحد، بما فيه الأجزاء التي لا تحتاج البيانات.
- **فرق ومهارات متمركزة على قاعدة البيانات.** حين يكون أكثر الناس معرفة بالنظام مطوري قواعد بيانات، يتراكم المنطق حيث هم منتجون.
- **دوال مدمجة مريحة.** `FOR XML`، و`FOR JSON`، و`json_build_object`، و`to_char`، و`string_agg`، ودوال التعبيرات النمطية تجعل التنسيق في SQL سهل الكتابة، فينتشر.
- **مشغّلات للآثار الجانبية.** منطق التدقيق، وإلغاء التطبيع، والإشعار المنفذ مشغّلات يعمل داخل كل معاملة كتابة.
- **التقارير على قاعدة البيانات المعاملاتية.** الاستعلامات التحليلية التي تمسح نطاقات كبيرة تتشارك الخادم نفسه مع إدخال الطلبات الحساس لزمن الاستجابة.

## العواقب

- **اختناق توسع واحد.** تتوسع طبقات التطبيق أفقيًا بـ[التوسع التلقائي](../التوسع-التلقائي/). وتتوسع قواعد البيانات العلائقية عادةً رأسيًا، وللانتقال إلى آلة أكبر سقف وسعر ينمو أسرع من السعة.
- **تنافس للجميع.** وحدة المعالجة المصروفة على تنسيق تقرير واحد وحدة معالجة غير متاحة لاستعلام الدفع. والأقفال المحتجزة أثناء الإجراءات الطويلة تسد الكتّاب الآخرين.
- **كلفة أعلى.** حوسبة قاعدة البيانات وترخيصها عادةً الأغلى لكل نواة في الحزمة.
- **اختبار ونشر أصعب.** المنطق في الإجراءات المخزنة يُرقَّم، ويُختبر، ويُنشر بأدوات مختلفة عن التطبيق، والتراجع عنه محرج.
- **قابلية ملاحظة أضعف.** ترى مراقبة أداء التطبيقات استعلامًا بطيئًا واحدًا، لا أي خطوة داخل إجراء من 600 سطر بطيئة.
- **[الارتهان للمورّد](../الارتهان-للمورّد/).** تختلف لهجات SQL الإجرائية (T-SQL، وPL/pgSQL، وPL/SQL)، فالمنطق فيها يربط التطبيق بمحرك واحد.

## مثال

تعرض خدمة فوترة فواتير العميل قائمةً منسقة. ونقل أحدهم التنسيق إلى SQL «لتوفير رحلة ذهاب وإياب»، فتبني قاعدة البيانات نصوص العرض، وتترجم العملة، وتجمّع وثيقة JSON لكل طلب.

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

export class InvoiceListService {
  constructor(private readonly db: Db) {}

  // Returns a ready-to-send JSON document built entirely by PostgreSQL.
  async listForCustomer(customerId: string, locale: string): Promise<unknown> {
    const [row] = await this.db.query<{ doc: unknown }>(
      `SELECT json_build_object(
          'customer', initcap(c.name),
          'invoices', coalesce(json_agg(json_build_object(
              'number', 'INV-' || lpad(i.number::text, 8, '0'),
              'issued', to_char(i.issued_at, 'FMMonth DD, YYYY'),
              'total',  format_money(i.total_cents, i.currency, $2),
              'status', CASE WHEN i.paid_at IS NOT NULL THEN 'Paid'
                             WHEN i.due_at < now() THEN 'Overdue (' || (now()::date - i.due_at::date) || ' days)'
                             ELSE 'Due ' || to_char(i.due_at, 'Mon DD') END,
              'lines',  (SELECT string_agg(l.description || ' x' || l.quantity, '; ' ORDER BY l.position)
                           FROM invoice_lines l WHERE l.invoice_id = i.id)
            ) ORDER BY i.issued_at DESC), '[]'::json)
        ) AS doc
         FROM customers c
         LEFT JOIN invoices i ON i.customer_id = c.id
        WHERE c.id = $1
        GROUP BY c.id, c.name`,
      [customerId, locale],
    );
    return row?.doc ?? null;
  }
}
// format_money is a PL/pgSQL function with a locale lookup table and per-row string work.
```

هذا الاستعلام صحيح ورحلة ذهاب وإياب واحدة فقط، ولذلك بدا تحسينًا. لكن كل صف فاتورة يشغّل دالة PL/pgSQL، وعدة تحويلات نصية، واستعلامًا فرعيًا مترابطًا بـ`string_agg`، وتجمّع قاعدة البيانات وثيقة JSON كاملة في الذاكرة. وتحت الحمل، تتسلق وحدة معالجة قاعدة البيانات بينما تخمل نسخ Node.js أمامها. وتغيير صيغة تاريخ يتطلب ترحيل قاعدة بيانات، ودعم إعداد محلي جديد يعني تعديل جدول بحث لا يفهمه إلا فريق قاعدة البيانات.

## الحل بعد إعادة الهيكلة

دع قاعدة البيانات تفعل ما تجيده (الاختيار، والربط، والترشيح، والتجميع، والفرز) وتعيد صفوفًا مدمجة بأنواع. وأجرِ التنسيق، والترجمة المحلية، وتجميع الوثائق في طبقة التطبيق، التي تستطيع توسيعها أفقيًا بثمن زهيد. ويقولها إرشاد Azure ببساطة: انقل المعالجة من خادم قاعدة البيانات إلى طبقات التطبيق الأخرى، لكن أبقِ العمليات التي حُسّنت قاعدة البيانات لها في قاعدة البيانات.

```typescript
interface InvoiceRow {
  id: string;
  number: number;
  issued_at: Date;
  due_at: Date;
  paid_at: Date | null;
  total_cents: number;
  currency: string;
}
interface LineRow { invoice_id: string; description: string; quantity: number }

export interface InvoiceView {
  number: string;
  issued: string;
  total: string;
  status: string;
  lines: string;
}

export class InvoiceQueries {
  constructor(private readonly db: Db) {}

  async invoicesFor(customerId: string, limit = 50): Promise<{ name: string; invoices: InvoiceRow[]; lines: LineRow[] }> {
    const [customer] = await this.db.query<{ name: string }>("SELECT name FROM customers WHERE id = $1", [customerId]);
    if (!customer) throw new Error(`Unknown customer ${customerId}`);
    const invoices = await this.db.query<InvoiceRow>(
      `SELECT id, number, issued_at, due_at, paid_at, total_cents, currency
         FROM invoices WHERE customer_id = $1
        ORDER BY issued_at DESC LIMIT $2`,
      [customerId, limit],
    );
    const lines = invoices.length === 0 ? [] : await this.db.query<LineRow>(
      `SELECT invoice_id, description, quantity FROM invoice_lines
        WHERE invoice_id = ANY($1) ORDER BY invoice_id, position`,
      [invoices.map((i) => i.id)],
    );
    return { name: customer.name, invoices, lines };
  }
}

// Pure formatting, runs on horizontally scaled application instances.
export function toInvoiceViews(invoices: InvoiceRow[], lines: LineRow[], locale: string, now = new Date()): InvoiceView[] {
  const linesByInvoice = Map.groupBy(lines, (l) => l.invoice_id);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "long" });
  const shortDate = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" });
  const msPerDay = 86_400_000;

  return invoices.map((inv) => {
    const money = new Intl.NumberFormat(locale, { style: "currency", currency: inv.currency });
    const overdueDays = Math.floor((now.getTime() - inv.due_at.getTime()) / msPerDay);
    const status = inv.paid_at ? "Paid"
      : overdueDays > 0 ? `Overdue (${overdueDays} days)`
      : `Due ${shortDate.format(inv.due_at)}`;
    return {
      number: `INV-${String(inv.number).padStart(8, "0")}`,
      issued: date.format(inv.issued_at),
      total: money.format(inv.total_cents / 100),
      status,
      lines: (linesByInvoice.get(inv.id) ?? []).map((l) => `${l.description} x${l.quantity}`).join("; "),
    };
  });
}

// Usage in a request handler:
// const { name, invoices, lines } = await new InvoiceQueries(db).invoicesFor(customerId);
// res.json({ customer: name, invoices: toInvoiceViews(invoices, lines, req.locale) });
```

(`Map.groupBy` من ES2024؛ وفي بيئات التشغيل الأقدم، ابنِ الخريطة بحلقة.)

تشغّل قاعدة البيانات الآن ثلاث عمليات بحث مفهرسة تعيد صفوفًا ضيقة؛ ولا تحلل إعدادًا محليًا ولا تبني نصًا أبدًا. والتنسيق دالة نقية تستطيع اختبارها وحدةً بتواريخ ثابتة، وإضافة إعداد محلي تغيير في الكود، لا ترحيل. وما زال عدد الاستعلامات صغيرًا وثابتًا، فلم تقايض نمطًا مضادًا بـ[الإدخال والإخراج الثرثار](../الإدخال-والإخراج-الثرثار/).

بعيدًا عن نقل التنسيق، انظر إلى المصادر الشائعة الأخرى للحمل:

- **التقارير ولوحات المعلومات:** قدّمها من نسخة قراءة متماثلة، أو [العرض المجسّد](../العرض-المجسّد/)، أو نموذج قراءة منفصل، كما في [فصل مسؤولية الأوامر والاستعلامات](../فصل-مسؤولية-الأوامر-والاستعلامات/).
- **القراءات الساخنة نادرة التغير:** ضع طبقة [التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/) أمامها حتى لا تصل القراءات المتكررة إلى قاعدة البيانات أبدًا.
- **الآثار الجانبية القائمة على المشغّلات:** استبدل بها أحداث التطبيق أو [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/)، حتى تبقى معاملة الكتابة قصيرة.
- **قواعد العمل في الإجراءات:** انقلها إلى [طبقة الخدمة](../طبقة-الخدمة/) أو نموذج مجال حيث يمكن اختبارها مع باقي الكود.

قِس قبل وبعد. استخدم أدوات قاعدة البيانات نفسها (`EXPLAIN ANALYZE` في PostgreSQL، وQuery Store في SQL Server) لإيجاد الاستعلامات ذات أعلى وقت معالجة إجمالي، لا فقط أبطأ تنفيذ منفرد، واختبر الحمل بتزامن واقعي.

## متى تستخدمه

إبقاء المعالجة في قاعدة البيانات القرار الصائب في بعض المواقف:

- **عمل قائم على المجموعات يقلل البيانات.** الترشيح، والربط، والتجميع، والتلخيص في SQL أرخص من شحن الصفوف إلى التطبيق. ونقل `SUM` خارج قاعدة البيانات هو النمط المضاد [الجلب الزائد](../الجلب-الزائد/)، لا علاج لهذا.
- **قواعد سلامة البيانات.** القيود، والمفاتيح الأجنبية، وفحوص التفرد تنتمي إلى قاعدة البيانات، لأنها وحدها تستطيع فرضها عبر كل الكتّاب.
- **عمليات البيانات بالجملة.** تعليمات `UPDATE ... FROM` أو `INSERT ... SELECT` الكبيرة التي تلمس ملايين الصفوف أسرع بكثير في مكانها من صفًا صفًا عبر التطبيق.
- **حمل منخفض متوقع.** أداة داخلية ببضع عشرات من المستخدمين على قاعدة بيانات مفرطة الحجم لن تبلغ الاختناق أبدًا؛ وقد يكون تجميع المنطق في الإجراءات مقبولًا إن كان الفريق متمكنًا منها.
- **الحدود الأمنية.** تكشف بعض المؤسسات للتطبيقات الإجراءات المخزنة فقط للتدقيق وأقل الصلاحيات. أبقِ تلك الإجراءات رقيقة.

## متى لا تستخدمه

- **التنسيق والعرض.** التواريخ، والعملات، والترجمة المحلية، وHTML، وتجميع الوثائق تنتمي إلى التطبيق أو العميل.
- **الحساب الثقيل على وحدة المعالجة.** محركات التسعير، ونماذج التقييم، ومعالجة النصوص، والتشفير تتوسع أفضل على نسخ تطبيق عديمة الحالة.
- **المنطق الذي يتغير كثيرًا.** قواعد العمل التي تتغير كل سباق تحتاج خط أنابيب الاختبار والنشر للتطبيق.
- **أنظمة معالجة المعاملات عبر الإنترنت (OLTP) عالية التزامن.** كل ميلي ثانية من معالجة قاعدة البيانات لكل طلب تتضاعف بحركة مرور الذروة على الطبقة الأقل مرونة.
- **قواعد البيانات المشتركة متعددة المستأجرين.** إجراء ثقيل لمستأجر واحد يُضعف الجميع، مشكلة [الجار المزعج](../الجار-المزعج/).

## أنماط ذات صلة

- [الجلب الزائد](../الجلب-الزائد/): الخطأ المعاكس؛ سحب البيانات الخام إلى التطبيق لترشيحها أو تجميعها. أصلح قاعدة البيانات المشغولة دون التسبب فيه.
- [الواجهة الأمامية المشغولة](../الواجهة-الأمامية-المشغولة/): المشكلة نفسها في الطبقة الأعلى، حين تؤدي طبقة الويب عملًا ثقيلًا على خيوط الطلبات.
- [الإدخال والإخراج الثرثار](../الإدخال-والإخراج-الثرثار/) و[مشكلة استعلامات N+1](../مشكلة-استعلامات-n+1/): مشكلات رحلات الذهاب والإياب التي تحاول الفرق أحيانًا حلها بنقل كل شيء إلى إجراء واحد.
- [العرض المجسّد](../العرض-المجسّد/): يحسب نتائج الاستعلامات المكلفة مسبقًا حتى لا يُعاد حسابها في كل طلب.
- [فصل مسؤولية الأوامر والاستعلامات](../فصل-مسؤولية-الأوامر-والاستعلامات/): يفصل أعباء القراءة عن قاعدة بيانات الكتابة.
- [التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/): يقلل القراءات المتكررة مقابل قاعدة البيانات.
- [طبقة الخدمة](../طبقة-الخدمة/): مسكن لعمليات العمل خارج الإجراءات المخزنة.

## المراجع وقراءات إضافية

- Microsoft، «Busy Database antipattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/busy-database/>
- Microsoft، «Performance antipatterns for cloud applications»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017. خلفية عن توسيع قواعد البيانات، والتكرار، وفصل أعباء القراءة.
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. يناقش أين ينبغي أن يعيش منطق المجال، بما فيه مفاضلات الإجراءات المخزنة. <https://martinfowler.com/books/eaa.html>
- Baron Schwartz وPeter Zaitsev وVadim Tkachenko، *High Performance MySQL*، الطبعة الثالثة، O'Reilly Media، 2012. إرشاد عملي حول كلفة الاستعلامات، وتحليل الأداء، وحمل الخادم.
- توثيق PostgreSQL، «Using EXPLAIN». <https://www.postgresql.org/docs/current/using-explain.html>
- Michael T. Nygard، *Release It! Design and Deploy Production-Ready Software*، الطبعة الثانية، Pragmatic Bookshelf، 2018. يغطي أنماط الاستقرار المضادة، وآثار التوسع، والسعة في أنظمة الإنتاج. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Wikipedia، «Stored procedure». <https://en.wikipedia.org/wiki/Stored_procedure>
