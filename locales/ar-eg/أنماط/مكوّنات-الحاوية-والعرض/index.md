---
title: مكوّنات الحاوية والعرض
slug: مكوّنات-الحاوية-والعرض
category: user-interface
kind: pattern
summary: قسّم مكونات واجهة المستخدم إلى مكونات عرضية لا تعرض إلا ما تستقبله عبر الخصائص ومكونات حاوية تجلب البيانات، وتحمل الحالة، وتمررها نزولًا.
aliases:
  - مكوّنات الحاوية والعرض
  - المكونات الذكية والغبية
  - المكونات ذات الحالة وعديمة الحالة
  - Container-Presentational Components
  - Smart and Dumb Components
  - Stateful and Stateless Components
tags:
  - react
  - components
  - separation-of-concerns
  - front-end
related:
  - المكوّن-عالي-الرتبة
  - خصائص-العرض
  - المزوّد
  - فلَكس
  - العرض-السلبي
  - نموذج-العرض-التقديمي
  - فصل-الاهتمامات
  - التصميم-الذري
---
# مكوّنات الحاوية والعرض

## ملخص

يقسم فصل الحاوية والعرض مكونات واجهة المستخدم إلى دورين. تقرر المكونات العرضية كيف تبدو الأشياء: تستقبل البيانات والاستدعاءات الراجعة عبر الخصائص وتعرض الترميز، دون معرفة من أين جاءت البيانات. وتقرر المكونات الحاوية كيف تعمل الأشياء: تجلب البيانات، وتشترك في المخازن، وتحمل الحالة، وتمرر النتائج إلى المكونات العرضية. نشر Dan Abramov هذا الفصل لـReact عام 2015، ولاحظ لاحقًا أن الخطافات تجعل الفصل الصارم غير ضروري في معظم الكود، وإن كانت الفكرة الأساسية لا تزال تؤتي ثمارها.

## أسماء أخرى

المكونات الذكية والغبية، والمكونات ذات الحالة وعديمة الحالة، والمكونات السمينة والنحيفة، والشاشة والمكوّن. والفكرة الأساسية [فصل الاهتمامات](https://en.wikipedia.org/wiki/Separation_of_concerns) مطبقًا عند حد المكوّن.

## الغرض

إبقاء منطق العرض خاليًا من الوصول إلى البيانات والآثار الجانبية، حتى يمكن إعادة استخدام الأجزاء المرئية من الواجهة، ومعاينتها، واختبارها بمعزل، ويمكن تغيير منطق البيانات دون لمس الترميز.

## المشكلة

تأمل صفحة سجل الطلبات في منطقة حساب العميل. النسخة الأولى مكوّن واحد. يقرأ معرّف المستخدم من الموجّه، ويستدعي `fetch("/api/orders?customer=...")` في أثر، ويحتفظ بـ`loading`، و`error`، و`orders`، و`statusFilter` في الحالة، ويعالج زر «ألغِ الطلب» باستدعاء الواجهة البرمجية وإعادة الجلب، ويعرض جدولًا قابلًا للتصفية بشارات حالة، وعملة منسقة، وحالة فارغة.

يعمل ذلك المكوّن، ثم تصل ثلاثة طلبات في الدورة نفسها. يريد فريق الدعم جدول الطلبات نفسه في أداة الإدارة الداخلية لديهم، لكن مغذى من واجهة برمجية مختلفة تعيد طلبات أي عميل. ويريد فريق التصميم كل حالة للجدول (التحميل، والفارغ، والخطأ، وعشرة طلبات، وطلب ملغى) في معرض المكونات حتى يراجعوها. ويريد فريق ضمان الجودة اختبارات للحالة الفارغة وتنسيق العملة دون محاكاة `fetch` والموجّه.

لا شيء من ذلك سهل، لأن الترميز والوصول إلى البيانات ملحومان معًا. ولإظهار الجدول في المعرض يجب أن تزيف شبكة. ولإعادة استخدامه في أداة الإدارة يجب أن تتفرع منه أو تضيف خاصية `source` تبدّل بين واجهتين برمجيتين داخل المكوّن. وكل اختبار لكيفية ظهور الجدول يجرّ معه كيفية وصول البيانات.

## السياق والقوى المؤثرة

- **يظهر العنصر المرئي نفسه بمصادر بيانات مختلفة.** عروض العميل والإدارة، والبيانات الحية والمحاكاة، والحقيقي والمعاينة.
- **يريد المصممون والمطورون رؤية كل حالة مرئية.** تعمل معارض المكونات مثل Storybook أفضل مع مكونات تأخذ كل شيء خصائص.
- **يتغير منطق البيانات وفق جدوله الخاص.** الانتقال من REST إلى GraphQL، أو إضافة التخزين المؤقت، ينبغي ألا يتطلب تحرير الترميز.
- **ينبغي أن تكون اختبارات العرض رخيصة.** عرض مكوّن بخصائص سريع وحتمي؛ وعرض مكوّن يجلب ليس كذلك.
- **للفصل كلفة.** مكونان وواجهة خصائص حيث يكفي واحد، إضافة إلى إغراء الفصل حيث لا شيء يُفصل.
- **تطمس الخطافات الخط.** يستطيع خطاف مخصص سحب منطق البيانات خارج مكوّن دون إنشاء مكوّن ثانٍ إطلاقًا.

## الحل

أعطِ كل مكوّن إحدى وظيفتين.

- **المكوّن العرضي.** يهتم بكيف تبدو الأشياء. يستقبل البيانات والاستدعاءات الراجعة حصرًا عبر الخصائص. ويحمل على الأكثر حالة خاصة بالواجهة فقط (هل القائمة المنسدلة مفتوحة، وأي صف تحت المؤشر). ولا يستورد مخازن، أو عملاء واجهات برمجية، أو موجّهات، أو سياقًا يحمل بيانات التطبيق. ويُكتب عادةً مكوّن دالة عاديًا. وكثيرًا ما يحتوي مكونات عرضية أخرى ويُعاد استخدامه في أماكن كثيرة.
- **المكوّن الحاوي.** يهتم بكيف تعمل الأشياء. يجلب البيانات، ويشترك في المخازن، ويقرأ معاملات المسار، ويحمل حالة التطبيق، ويعرّف الاستدعاءات الراجعة التي تنفذ الآثار الجانبية. ويعرض قليلًا من الترميز الخاص به أو لا شيء، عادةً مكوّنًا عرضيًا واحدًا بخصائص مملوءة.

العقد بينهما هو واجهة خصائص المكوّن العرضي. وتلك الواجهة واجهة برمجية صغيرة منمّطة تقول بالضبط ما يحتاجه العرض. وأي شيء يستوفيها، حاويةً كان، أو اختبارًا، أو قصة معرض، يستطيع قيادة العرض.

هذه صيغة عصر React لفكرة قديمة. يجرّد [العرض السلبي](../العرض-السلبي/) لدى Martin Fowler أيضًا العرض من المنطق ويتركه ليُقاد من الخارج. والفرق أن الحاوية هي نفسها مكوّن في الشجرة نفسها، لا كائن مقدّم منفصل، وأن المكوّن العرضي يستقبل البيانات بدلًا من أن يُنخز باستدعاءات ضبط.

## البنية

```mermaid
flowchart TD
    Router[Route params] --> C[OrderHistoryContainer]
    API[(Orders API)] <--> C
    C -- "orders, status, onCancel" --> P[OrderTable]
    P --> Row[OrderRow]
    P --> Badge[StatusBadge]
    Story[Gallery story or test] -- "fixed props" --> P
    Admin[AdminOrdersContainer] -- "orders, status, onCancel" --> P
```

تملك الحاوية المحادثة مع العالم الخارجي: معاملات المسار داخلة، واستدعاءات الواجهة البرمجية خارجة. وتحوّل النتائج إلى خصائص وتعرض `OrderTable` العرضي، الذي يركّب قطعًا عرضية أصغر. وتستطيع قصة معرض، أو اختبار، أو حاوية مختلفة (حاوية أداة الإدارة) عرض الجدول نفسه بتوفير الخصائص نفسها.

## مثال

أولًا الجانب العرضي. يعرف كيف تبدو الطلبات ولا شيء عن مصدرها.

```tsx
export interface OrderSummary {
  id: string;
  placedAt: string; // ISO 8601
  totalCents: number;
  currency: string;
  status: "pending" | "shipped" | "delivered" | "canceled";
}

export type LoadState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; orders: OrderSummary[] };

export interface OrderTableProps {
  state: LoadState;
  statusFilter: OrderSummary["status"] | "all";
  onStatusFilterChange: (status: OrderTableProps["statusFilter"]) => void;
  onCancel?: (orderId: string) => void; // omitted where canceling is not allowed
  cancelingId?: string;
}

const money = (cents: number, currency: string) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);

export function OrderTable({ state, statusFilter, onStatusFilterChange, onCancel, cancelingId }: OrderTableProps) {
  if (state.kind === "loading") return <p role="status">Loading orders...</p>;
  if (state.kind === "error") return <p role="alert">Could not load orders: {state.message}</p>;

  const visible = statusFilter === "all" ? state.orders : state.orders.filter((o) => o.status === statusFilter);

  return (
    <section>
      <label>
        Status{" "}
        <select value={statusFilter} onChange={(e) => onStatusFilterChange(e.target.value as OrderTableProps["statusFilter"])}>
          <option value="all">All</option>
          <option value="pending">Pending</option>
          <option value="shipped">Shipped</option>
          <option value="delivered">Delivered</option>
          <option value="canceled">Canceled</option>
        </select>
      </label>
      {visible.length === 0 ? (
        <p>No orders match this filter.</p>
      ) : (
        <table>
          <thead>
            <tr><th>Order</th><th>Placed</th><th>Total</th><th>Status</th><th /></tr>
          </thead>
          <tbody>
            {visible.map((order) => (
              <tr key={order.id}>
                <td>{order.id}</td>
                <td>{new Date(order.placedAt).toLocaleDateString("en-US")}</td>
                <td>{money(order.totalCents, order.currency)}</td>
                <td><StatusBadge status={order.status} /></td>
                <td>
                  {onCancel && order.status === "pending" && (
                    <button disabled={cancelingId === order.id} onClick={() => onCancel(order.id)}>
                      {cancelingId === order.id ? "Canceling..." : "Cancel"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function StatusBadge({ status }: { status: OrderSummary["status"] }) {
  return <span className={`badge badge--${status}`}>{status}</span>;
}
```

والآن الحاوية لصفحة حساب العميل. تقرأ المسار، وتتحدث إلى الواجهة البرمجية، وتملك الحالة. ولا تعرض إلا الجدول.

```tsx
import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { OrderTable, type LoadState, type OrderTableProps, type OrderSummary } from "./OrderTable";

export function OrderHistoryContainer() {
  const { customerId } = useParams<{ customerId: string }>();
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [statusFilter, setStatusFilter] = useState<OrderTableProps["statusFilter"]>("all");
  const [cancelingId, setCancelingId] = useState<string>();

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch(`/api/customers/${customerId}/orders`, { signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setState({ kind: "ready", orders: (await res.json()) as OrderSummary[] });
    } catch (err) {
      if (!signal?.aborted) setState({ kind: "error", message: (err as Error).message });
    }
  }, [customerId]);

  useEffect(() => {
    const controller = new AbortController();
    setState({ kind: "loading" });
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const cancel = async (orderId: string) => {
    setCancelingId(orderId);
    try {
      await fetch(`/api/orders/${orderId}/cancel`, { method: "POST" });
      await load();
    } finally {
      setCancelingId(undefined);
    }
  };

  return (
    <OrderTable
      state={state}
      statusFilter={statusFilter}
      onStatusFilterChange={setStatusFilter}
      onCancel={cancel}
      cancelingId={cancelingId}
    />
  );
}
```

يظهر المردود في المستهلكَين الآخرين. تعرض قصة معرض أو اختبار الجدول بخصائص ثابتة وبلا شبكة:

```tsx
import { render, screen } from "@testing-library/react";
import { OrderTable } from "./OrderTable";

test("shows an empty message when the filter matches nothing", () => {
  render(
    <OrderTable
      state={{ kind: "ready", orders: [{ id: "A-1001", placedAt: "2026-03-02T10:00:00Z", totalCents: 4_250, currency: "USD", status: "delivered" }] }}
      statusFilter="pending"
      onStatusFilterChange={() => {}}
    />,
  );
  expect(screen.getByText("No orders match this filter.")).toBeTruthy();
});
```

وتكتب أداة الإدارة حاويتها الصغيرة الخاصة مقابل واجهة برمجية مختلفة، وتحذف `onCancel` لأن موظفي الدعم يلغون عبر سير عمل آخر، وتعيد استخدام `OrderTable` دون تغيير.

مع الخطافات، تستطيع كثيرًا تخطي المكوّن الحاوي ونقل منطقه إلى خطاف مخصص مثل `useCustomerOrders(customerId)` يعيد `{ state, cancel, cancelingId }`. ثم يستدعي مكوّن الصفحة الخطاف ويعرض `OrderTable`. ينجو الفصل؛ ولا يختفي إلا المكوّن الإضافي.

## متى تستخدمه

- يجب أن يعرض مكوّن مرئي بيانات من أكثر من مصدر، مثل عروض العميل والإدارة للجدول نفسه.
- تصون معرض مكونات أو نظام تصميم وتحتاج كل حالة مرئية قابلة للإنتاج من الخصائص.
- ينبغي أن تعمل اختبارات العرض دون محاكاة شبكة، أو موجّهات، أو مخازن.
- يملك أشخاص مختلفون المظهر ومنطق البيانات، وتريد واجهة خصائص منمّطة وسيلةً للتسليم.
- يُرجّح أن تتغير طبقة البيانات (واجهة برمجية جديدة، أو تخزين مؤقت جديد، أو مكتبة مخازن جديدة) بينما تبقى المرئيات ثابتة.

## متى لا تستخدمه

- قاعدةً شاملة لكل مكوّن. لا تكسب لوحة إعدادات لمرة واحدة بمصدر بيانات واحد إلا القليل من قسمتها إلى اثنين.
- حين يستطيع خطاف مخصص حمل منطق البيانات. يعطيك الخطاف الفصل نفسه دون المكوّن الإضافي.
- للمستهلكين المتداخلين عميقًا الذين يحتاجون كلهم البيانات نفسها. يخلق تمرير الخصائص عبر طبقات عرضية كثيرة حفر الخصائص؛ وكثيرًا ما يلائم [المزوّد](../المزوّد/) في الأعلى أفضل.
- حين لن تحتوي «الحاوية» إلا تمريرًا لخاصية واحدة. تلك طبقة فارغة، لا فصل.
- في أطر مكونات الخادم حيث يجلب مكوّن الخادم أصلًا ويعرض مكوّن العميل أصلًا. رسم الإطار الخط نيابة عنك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| المكونات العرضية قابلة لإعادة الاستخدام عبر مصادر البيانات | ملفات أكثر وواجهة خصائص لكل فصل |
| كل حالة مرئية قابلة للإنتاج من الخصائص في المعارض والاختبارات | يشجع الفصل المبكر لمكونات لا تتغير أبدًا |
| يمكن تغيير منطق البيانات دون لمس الترميز | قد تصبح الحاويات تمريرات رقيقة تضيف مراوغة |
| توثّق واجهات الخصائص بالضبط ما يحتاجه العرض | تؤدي الأشجار العميقة من المكونات العرضية إلى حفر الخصائص |
| ملكية واضحة بين الاهتمامات المرئية واهتمامات البيانات | تقدم الخطافات الفائدة نفسها ببنية أقل، ما يجعل الفصل يبدو قديمًا |

التوتر المحوري بين الفصل والمراسم. المكوّن العرضي بواجهة خصائص نظيفة من أكثر الأشياء قابلية لإعادة الاستخدام التي تستطيع بناءها في قاعدة كود واجهة مستخدم. لكن كل فصل يضيف ملفًا وواجهة، ومعظم المكونات ليس لها إلا مصدر بيانات واحد. وكتب Abramov نفسه عام 2019 أنه لم يعد يقترح فصل المكونات بهذه الطريقة افتراضيًا، لأن الخطافات تدعك تستخرج المنطق دون المكوّن الإضافي. والقاعدة المفيدة هي التي تحت النمط: أبقِ كود العرض خاليًا من الوصول إلى البيانات حيث ستستفيد إعادة الاستخدام أو الاختبار، واستخدم أي آلية (حاوية، أو خطاف، أو [المكوّن عالي الرتبة](../المكوّن-عالي-الرتبة/)) هي الأخف.

## ملاحظات التنفيذ

- **ارسم الخط عند واجهة الخصائص.** إن استورد مكوّن عميل واجهة برمجية، أو مخزنًا، أو خطاف موجّه، فليس عرضيًا، أيًّا كان ما يقوله اسمه.
- **الحالة الخاصة بالواجهة فقط مقبولة في المكونات العرضية.** حالة التحويم أو قائمة مفتوحة لا تجعل المكوّن «ذكيًا». بيانات التطبيق تفعل.
- **مذج التحميل والأخطاء بيانات.** يدع اتحاد مميَّز مثل `LoadState` المكوّن العرضي يعرض كل حالة، ويدع القصص تغطي كلًّا منها.
- **اجعل القدرات الاختيارية خصائص اختيارية.** حذف `onCancel` يخفي زر الإلغاء؛ وهذا أنظف من علم `canCancel` منفصل.
- **ولّد الحاويات حين يكون النمط آليًا.** الدالة `connect` في React Redux هي [المكوّن عالي الرتبة](../المكوّن-عالي-الرتبة/) يبني حاوية من دالتي تعيين.
- **لا تسمّ المجلدات حسب الدور.** تجميع الملفات في مجلدي `containers/` و`components/` يبعثر الميزة عبر الشجرة. أبقِ كل حاوية بجوار العرض الذي تقوده.

## استخدامات معروفة

- سمّى مقال Dan Abramov عام 2015 النمط لـReact، وشكّل توجيهات Redux المبكرة.
- تولّد الدالة `connect` في React Redux مكونات حاوية تعيّن حالة المخزن والإرسال إلى خصائص مكوّن عرضي.
- تعتمد معارض المكونات مثل Storybook على مكونات تعرض بالكامل من الخصائص.
- يقسم Next.js App Router وأطر React Server Components الأخرى العمل على خط مماثل، بمكونات خادم تجلب البيانات ومكونات عميل تعالج التفاعل.

## أنماط ذات صلة

- [المكوّن عالي الرتبة](../المكوّن-عالي-الرتبة/): دالة تولّد الحاويات، كما تفعل `connect` في React Redux.
- [خصائص العرض](../خصائص-العرض/): طريقة أخرى لإعطاء بيانات الحاوية لترميز عشوائي، مع اختيار المستدعي للعرض.
- [المزوّد](../المزوّد/): يوفر البيانات المشتركة عميقًا في الشجرة، مقللًا الخصائص التي يجب أن تمررها الحاويات نزولًا.
- [فلَكس](../فلَكس/): معمارية المخازن التي اشتركت فيها الحاويات المبكرة.
- [العرض السلبي](../العرض-السلبي/): نمط عصر سطح المكتب لعرض خالٍ من المنطق يُقاد من الخارج.
- [نموذج العرض التقديمي](../نموذج-العرض-التقديمي/): يسحب حالة العرض وسلوكه إلى كائن نموذج منفصل؛ وتلعب الحاويات دورًا مماثلًا داخل شجرة المكونات.
- [فصل الاهتمامات](../فصل-الاهتمامات/): المبدأ الذي يطبقه هذا النمط.
- [التصميم الذري](../التصميم-الذري/): مفردات لتنظيم المكونات العرضية نفسها.

## المراجع وقراءات إضافية

- Dan Abramov، «Presentational and Container Components»، Medium، 2015، مع ملاحظة تحديث عام 2019. <https://medium.com/@dan_abramov/smart-and-dumb-components-7ca2f9a7c7d0>
- Lydia Hallie وAddy Osmani، «Container/Presentational Pattern»، في *Learning Patterns*، patterns.dev.
- توثيق React، «Reusing Logic with Custom Hooks». <https://react.dev/learn/reusing-logic-with-custom-hooks>
- توثيق React Redux، «connect()». <https://react-redux.js.org/api/connect>
- توثيق React Redux، «Hooks». <https://react-redux.js.org/api/hooks>
- Martin Fowler، «GUI Architectures»، martinfowler.com، 2006. <https://martinfowler.com/eaaDev/uiArchs.html>
- ويكيبيديا، «Separation of concerns». <https://en.wikipedia.org/wiki/Separation_of_concerns>
