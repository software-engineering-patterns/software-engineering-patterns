---
title: المكوّن عالي الرتبة
slug: المكوّن-عالي-الرتبة
category: user-interface
kind: pattern
summary: دالة تأخذ مكوّنًا وتعيد مكوّنًا جديدًا يغلّفه، مضيفةً بيانات، أو سلوكًا، أو فحوصًا دون تغيير الأصل.
aliases:
  - المكوّن عالي الرتبة
  - HOC
  - محسِّن المكوّن
  - Higher-Order Component
  - Component Enhancer
tags:
  - react
  - components
  - composition
  - code-reuse
related:
  - الدالة-عالية-الرتبة
  - المزخرف
  - خصائص-العرض
  - مكوّنات-الحاوية-والعرض
  - المزوّد
  - المزيج
  - تركيب-الدوال
---
# المكوّن عالي الرتبة

## ملخص

المكوّن عالي الرتبة (HOC) دالة تأخذ مكوّنًا وتعيد مكوّنًا جديدًا. يعرض المكوّن المعاد الأصل، عادةً مع حقن خصائص إضافية، ويستطيع إضافة سلوك حوله: قراءة بيانات مشتركة، أو فحص صلاحيات، أو تتبع تحليلات، أو التقاط أخطاء. والفكرة هي [الدالة عالية الرتبة](https://en.wikipedia.org/wiki/Higher-order_function) مطبقة على مكونات واجهة المستخدم. وكانت المكونات عالية الرتبة الطريقة الرئيسية لمشاركة المنطق بين مكونات الأصناف في React من 2015 حتى وصول الخطافات عام 2019، ولا تزال تقابلها في المكتبات وقواعد الكود الأقدم.

## أسماء أخرى

HOC، ومحسِّن المكوّن (Component Enhancer)، والمكوّن المغلِّف (Wrapper Component). وتسمّي بعض المكتبات مصنع HOC المضبوط «محسِّنًا» أو «موصِّلًا».

## الغرض

إعادة استخدام منطق المكونات الشامل بتغليف المكونات في دالة، حتى يعيش المنطق في مكان واحد وتبقى المكونات المغلَّفة غير واعية بكيفية الحصول على خصائصها الإضافية.

## المشكلة

تأمل أداة الدعم الداخلية لمتجر إلكتروني. يرى موظفو الدعم دزينة لوحات: البحث عن الطلبات، وإصدار الاستردادات، وتصحيح العناوين، وملاحظات الحساب، وأعلام الاحتيال. وتحتاج كل لوحة الأشياء الثلاثة نفسها. تحتاج الموظف المسجل دخوله. ويجب أن تخفي نفسها، أو تُظهر رسالة «ليس لديك صلاحية وصول»، ما لم يحمل الموظف صلاحية محددة مثل `refunds:issue`. ويجب أن ترسل حدث تحليلات «عُرضت اللوحة» حين تُركّب، موسومًا باسم اللوحة.

في النسخة الأولى تفعل كل لوحة هذا بنفسها. تقرأ كلٌّ منها الجلسة، وتفحص الصلاحية بكود مختلف قليلًا، وتطلق حدث التحليلات في أثرها الخاص. ثم يطلب فريق الأمن تسجيل حالات رفض الصلاحية. ويطلب فريق المنتج اسم اللوحة على كل حدث تحليلات ليتبع مخطط تسمية جديدًا. تحتاج اثنتا عشرة لوحة التعديل نفسه، ويخطئ فيه اثنتان منها.

في عصر مكونات الأصناف لم تكن هناك طريقة نظيفة لمشاركة هذا. سمحت خلطات `createClass` المبكرة في React لعدة مصادر بالكتابة إلى حالة المكوّن نفسه ودوال دورة حياته، ما سبب تصادمات أسماء واعتماديات مخفية؛ ونشر فريق React في النهاية «Mixins Considered Harmful» لتوجيه الناس بعيدًا عنها. وربط الوراثة من صنف لوحة أساسي مشترك كل لوحة بهرمية واحدة. ما تريده طريقة لقول «تتطلب هذه اللوحة `refunds:issue`» مرة، تصريحيًا، وجعل الفحص، والتسجيل، وتوصيل الجلسة يحدث حولها.

## السياق والقوى المؤثرة

- **يظهر الاهتمام نفسه في مكونات كثيرة.** المصادقة، والصلاحيات، والتحليلات، وأعلام الميزات، واشتراكات البيانات تقطع عبر الميزات.
- **ينبغي أن تبقى المكونات مركزة.** ينبغي أن يكون نموذج الاسترداد عن الاستردادات، لا عن سباكة الجلسة.
- **التركيب يتفوق على الوراثة.** ليس لـReact عمدًا قصة وراثة مكونات، وأثبتت [الخلطات](https://en.wikipedia.org/wiki/Mixin) هشاشتها.
- **أمان الأنواع مهم.** يجب أن تختفي الخصائص المحقونة من نوع خصائص المكوّن الخارجي، وإلا سيُطلب من المستدعين خصائص لا يستطيعون توفيرها.
- **المغلِّفات غير مرئية في موضع الاستدعاء.** ما يفعله HOC مخفي عن الكود الذي يعرض المكوّن، وهذا يساعد ويضر.
- **الخطافات موجودة الآن.** في مكونات الدوال، يحل خطاف مخصص عادةً المشكلة نفسها بمراوغة أقل.

## الحل

اكتب دالة تستقبل مكوّنًا وتعيد مكوّنًا جديدًا.

```text
enhance: (Wrapped: Component<P>) => Component<P minus injected props>
```

المشاركون:

- **المكوّن المغلَّف**: المكوّن الأصلي. يصرّح بالخصائص التي يحتاجها، بما فيها تلك التي سيحقنها HOC، ولا يعرف شيئًا عن HOC.
- **المكوّن عالي الرتبة**: الدالة. تعرّف وتعيد مكوّنًا داخليًا يحصل على البيانات الإضافية (من السياق، أو مخزن، أو اشتراك)، ويقرر هل يعرض وكيف، ويعرض المكوّن المغلَّف بخصائصه الخاصة زائد المحقونة.
- **المكوّن المحسَّن**: المكوّن المعاد. يعرضه المستدعون مثل أي مكوّن آخر، ممررين فقط الخصائص التي لا يوفرها HOC.
- **مصنع HOC** (اختياري): دالة تأخذ ضبطًا وتعيد HOC، مثل `withPermission("refunds:issue")`. وهذا يدع المكونات عالية الرتبة تُضبط ثم تُركّب.

القواعد التي تبقي المكونات عالية الرتبة سليمة تأتي مباشرة من توثيق React: لا تغيّر المكوّن المغلَّف، ومرر الخصائص غير ذات الصلة، واضبط اسم عرض للتصحيح، وطبّق المكونات عالية الرتبة خارج العرض حتى تبقى هوية المكوّن مستقرة.

المكوّن عالي الرتبة هو صيغة واجهة المستخدم لنمط [المزخرف](../المزخرف/): يحافظ على الواجهة (مكوّن)، ويغلّف نسخة منها، ويضيف سلوكًا قبل التفويض أو بعده.

## البنية

```mermaid
flowchart LR
    Caller["Caller renders SecureRefundPanel with orderId"] --> U[withCurrentAgent]
    U --> A[withPermission]
    A --> T[withPanelTracking]
    T --> W[RefundPanel]
    Ctx[(Session context)] -.-> U
    Analytics[(Analytics client)] -.-> T
```

يضيف كل HOC طبقة واحدة حول المكوّن. يعرض المستدعي المكوّن المحسَّن الأبعد ولا يمرر إلا `orderId`. ويقرأ `withCurrentAgent` الجلسة ويحقن `agent`. ويفحص `withPermission` صلاحيات الموظف ويعرض رفضًا بدلًا من اللوحة عند الحاجة. ويطلق `withPanelTracking` حدث التحليلات، ولأنه يجلس داخل فحص الصلاحية، لا يعد إلا العروض المسموح بها. ويستقبل `RefundPanel` الأعمق `orderId` و`agent` ويعرض النموذج.

## مثال

يُفترض أن قطعتي الجلسة والتحليلات موجودتان في مكان آخر من التطبيق.

```tsx
import { createContext, useContext, useEffect, type ComponentType } from "react";

export interface Agent {
  id: string;
  name: string;
  permissions: ReadonlySet<string>;
}

export const SessionContext = createContext<Agent | null>(null);
declare const analytics: { track(event: string, properties: Record<string, string>): void };
declare const auditLog: { permissionDenied(agentId: string, permission: string): void };

const nameOf = (c: { displayName?: string; name: string }) => c.displayName || c.name || "Component";
```

يحقن HOC الأول الموظف المسجل دخوله. ويزيل نوع مخرجاته `agent` من الخصائص، فلا يُطلب من المستدعين أبدًا.

```tsx
export interface WithAgentProps {
  agent: Agent;
}

export function withCurrentAgent<P extends WithAgentProps>(Wrapped: ComponentType<P>) {
  function WithCurrentAgent(props: Omit<P, keyof WithAgentProps>) {
    const agent = useContext(SessionContext);
    if (!agent) return <p role="alert">Your session has expired. Please sign in again.</p>;
    // TypeScript cannot prove Omit<P, "agent"> & { agent } is P for a generic P, so assert it.
    const full = { ...props, agent } as unknown as P;
    return <Wrapped {...full} />;
  }
  WithCurrentAgent.displayName = `withCurrentAgent(${nameOf(Wrapped)})`;
  return WithCurrentAgent;
}
```

الثاني مصنع: اضبطه بصلاحية، واحصل على HOC عائدًا. ويحتاج `agent` من الطبقة خارجه، فيبقي `agent` في خصائصه الخاصة.

```tsx
export function withPermission(permission: string) {
  return function <P extends WithAgentProps>(Wrapped: ComponentType<P>) {
    function WithPermission(props: P) {
      const allowed = props.agent.permissions.has(permission);
      useEffect(() => {
        if (!allowed) auditLog.permissionDenied(props.agent.id, permission);
      }, [allowed, props.agent.id]);

      if (!allowed) return <p>You need the "{permission}" permission to use this panel.</p>;
      return <Wrapped {...props} />;
    }
    WithPermission.displayName = `withPermission(${permission})(${nameOf(Wrapped)})`;
    return WithPermission;
  };
}

export function withPanelTracking(panelName: string) {
  return function <P extends object>(Wrapped: ComponentType<P>) {
    function WithPanelTracking(props: P) {
      useEffect(() => {
        analytics.track("support_panel_viewed", { panel: panelName });
      }, []);
      return <Wrapped {...props} />;
    }
    WithPanelTracking.displayName = `withPanelTracking(${nameOf(Wrapped)})`;
    return WithPanelTracking;
  };
}
```

المكوّن المغلَّف عادي. يصرّح بما يحتاجه ويقوم بوظيفته الواحدة.

```tsx
interface RefundPanelProps extends WithAgentProps {
  orderId: string;
}

function RefundPanel({ orderId, agent }: RefundPanelProps) {
  const issueRefund = async (form: FormData) => {
    await fetch(`/api/orders/${orderId}/refunds`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        amountCents: Math.round(Number(form.get("amount")) * 100),
        reason: form.get("reason"),
        issuedBy: agent.id,
      }),
    });
  };

  return (
    <form action={issueRefund}>
      <h2>Refund order {orderId}</h2>
      <label>Amount (USD) <input name="amount" type="number" step="0.01" min="0.01" required /></label>
      <label>Reason <textarea name="reason" required /></label>
      <button type="submit">Issue refund as {agent.name}</button>
    </form>
  );
}

// Compose once, at module level, never inside render.
export const SecureRefundPanel = withCurrentAgent(
  withPermission("refunds:issue")(withPanelTracking("refunds")(RefundPanel)),
);

// Usage: the caller supplies only what the HOCs do not.
export function OrderPage({ orderId }: { orderId: string }) {
  return <SecureRefundPanel orderId={orderId} />;
}
```

تحصل كل لوحة أخرى الآن على المعاملة نفسها في سطر واحد، ويحدث تغيير تسجيل الصلاحيات في دالة واحدة بالضبط.

للمقارنة، السلوك نفسه في قاعدة كود تبدأ بالخطافات يبدو هكذا. إنه أقصر وأسهل تنميطًا، ولهذا يفضّله الكود الجديد عادةً.

```tsx
function useRequiredPermission(permission: string, panelName: string) {
  const agent = useContext(SessionContext);
  const allowed = agent?.permissions.has(permission) ?? false;
  useEffect(() => analytics.track("support_panel_viewed", { panel: panelName }), [panelName]);
  useEffect(() => {
    if (agent && !allowed) auditLog.permissionDenied(agent.id, permission);
  }, [agent, allowed, permission]);
  return { agent, allowed };
}
```

ما لا يستطيعه الخطاف هو أن يقرر، من الخارج، أن المكوّن ينبغي ألا يُعرض إطلاقًا. يجب أن يستدعي المكوّن الخطاف ويتفرع على `allowed` بنفسه. وتلك القدرة على تغليف العرض، بدلًا من تغذيته بالبيانات، هي حيث لا تزال المكونات عالية الرتبة تستحق مكانها.

## متى تستخدمه

- تحتاج تغليف العرض نفسه: حراسة مكوّن خلف صلاحية أو علم ميزة، أو إضافة حد أخطاء، أو تبديل احتياط.
- تعمل مع مكونات أصناف، لا تستطيع استدعاء الخطافات.
- تحتاج مكتبة تحسين مكونات لا تملكها، مثلًا بوصلها بمخزن أو حقن الترجمات.
- ينطبق التحسين المضبوط نفسه على مكونات كثيرة، والتعبير عنه بـ`export default withX(Component)` يُقرأ بوضوح.
- تريد أن يبقى المكوّن المغلَّف دالة نقية للخصائص للاختبار، مع تطبيق التحسين فقط عند التصدير.

## متى لا تستخدمه

- في كود مكونات الدوال الجديد حيث يعطي خطاف مخصص البيانات نفسها. تتجنب الخطافات طبقات التغليف وأبسط تنميطًا.
- حين ينبغي أن يختار المستدعي ما يعرضه بالبيانات المشتركة. تعطي [خصائص العرض](../خصائص-العرض/) أو خطاف المستدعي ذلك التحكم؛ ويقرر HOC نيابة عنه.
- حين ستكدّس أكثر من مكونين أو ثلاثة عالية الرتبة. تفوق تصادمات أسماء الخصائص و«جحيم المغلِّفات» في شجرة المكونات الفائدة.
- حين قد تتصادم أسماء الخصائص المحقونة مع خصائص يستخدمها المكوّن أصلًا. تدمج المكونات عالية الرتبة الخصائص بصمت.
- للبيانات التي يحتاجها أحفاد كثيرون. يشاركها [المزوّد](../المزوّد/) مرة بدلًا من تغليف كل مستهلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يعيش المنطق الشامل في دالة واحدة | الخصائص المحقونة غير مرئية في موضع الاستدعاء، فتظهر البيانات «من العدم» |
| يعمل مع مكونات الأصناف والدوال على حد سواء | قد تتصادم الخصائص من مكونات عالية الرتبة مختلفة وتكتب فوق بعضها بصمت |
| يستطيع تغليف العرض: حراسة المخرجات، أو استبدالها، أو زخرفتها | يضيف كل HOC طبقة إلى شجرة المكونات وإلى آثار المكدس |
| تبقى المكونات المغلَّفة بسيطة وقابلة للاختبار دون HOC | يحتاج تنميط المكونات عالية الرتبة العامة بشكل صحيح في TypeScript إلى `Omit` وتحويلات |
| قابل للضبط عبر المصانع وقابل للتركيب بالتداخل | لا تمر الدوال الساكنة والمراجع دون عمل إضافي |

التوتر المحوري بين التغليف والرؤية. يخفي HOC آلياته تمامًا، وهذا بالضبط سبب جاذبيته: لا يرى المكوّن المغلَّف الجلسة أو عميل التحليلات أبدًا. لكن الإخفاء نفسه يجعل معرفة مصدر خاصية صعبة، وحين يحقن كلٌّ من ثلاثة مكونات عالية الرتبة خصائص، تكون التصادمات صامتة. ونقلت الخطافات التوازن عام 2019 بجعل المنطق المشترك صريحًا عند نقطة الاستخدام. الجأ إلى HOC اليوم حين تحتاج التحكم في هل يُعرض المكوّن وكيف، لا لمجرد إعطائه بيانات.

## ملاحظات التنفيذ

- **لا تستدعِ HOC داخل العرض أبدًا.** ينشئ `const Enhanced = withX(Component)` داخل دالة عرض نوع مكوّن جديدًا مع كل عرض، فيفك React الشجرة الفرعية ويعيد تركيبها وتضيع حالتها.
- **لا تغيّر المدخل.** يتكسر ترقيع `Wrapped.prototype` أو دوال دورة حياته حين يرقّع مكونان عاليا الرتبة الدالة نفسها. غلّف بدلًا من ذلك.
- **اضبط `displayName`.** يسهل تصحيح `withPermission(refunds:issue)(RefundPanel)` في React DevTools أكثر بكثير من صف من المغلِّفات المجهولة.
- **مرر المراجع عند الحاجة.** يشير مرجع على المكوّن المحسَّن إلى المغلِّف، لا المكوّن الداخلي. استخدم `forwardRef` في React الأقدم، أو مرر `ref` خاصية عادية في React 19.
- **ارفع الساكنات عمدًا.** لا تُنسخ الأعضاء الساكنة لمكوّن صنف إلى المغلِّف. وحزمة `hoist-non-react-statics` موجودة لهذا.
- **الترتيب مهم.** تتركب المكونات عالية الرتبة من الداخل إلى الخارج. ويجب تطبيق فحص صلاحية يحتاج `agent` داخل HOC الذي يحقن `agent`. ويجعل مساعد `compose` صغير (انظر [تركيب الدوال](../تركيب-الدوال/)) الترتيب صريحًا.
- **اختبر القطع منفصلة.** اختبر المكوّن المغلَّف بخصائص عادية، واختبر كل HOC بتغليف مكوّن تافه يعرض خصائصه.

## استخدامات معروفة

- `connect` في React Redux أشهر HOC: يعيد `connect(mapState, mapDispatch)(Component)` مكوّنًا مشتركًا في المخزن.
- وفّر React Router حتى الإصدار 5 `withRouter` لحقن خصائص المسار.
- غلّفت `createFragmentContainer` في Relay المكونات بمتطلبات بياناتها في الواجهة البرمجية ما قبل الخطافات.
- يأخذ `React.memo` الخاص بـReact مكوّنًا ويعيد مكوّنًا مُذكّرًا، وهو على شكل HOC.
- قدمت مكتبات تدويل، وسمات، وتحليلات كثيرة مغلِّفات `withTranslation`، أو `withTheme`، أو `withTracking` إلى جانب الخطافات.

## أنماط ذات صلة

- [الدالة عالية الرتبة](../الدالة-عالية-الرتبة/): فكرة البرمجة الوظيفية التي يطبقها HOC على المكونات.
- [المزخرف](../المزخرف/): النمط الكائني الذي يعكسه HOC: الواجهة نفسها، وسلوك مغلَّف.
- [خصائص العرض](../خصائص-العرض/): البديل حيث يوفر المستدعي دالة عرض ويحتفظ بالتحكم في المخرجات.
- [مكوّنات الحاوية والعرض](../مكوّنات-الحاوية-والعرض/): تولّد المكونات عالية الرتبة مثل `connect` الحاويات تلقائيًا.
- [المزوّد](../المزوّد/): كثيرًا ما تقرأ المكونات عالية الرتبة من سياق مزوّد وتحقن القيمة خصائص.
- [المزيج](../المزيج/): المقاربة التي تخلّى عنها React لصالح المكونات عالية الرتبة.
- [تركيب الدوال](../تركيب-الدوال/): كيف تتحد عدة مكونات عالية الرتبة في محسِّن واحد.

## المراجع وقراءات إضافية

- توثيق React (القديم)، «Higher-Order Components». <https://legacy.reactjs.org/docs/higher-order-components.html>
- Dan Abramov، «Mixins Considered Harmful»، مدونة React، يوليو 2016. <https://legacy.reactjs.org/blog/2016/07/13/mixins-considered-harmful.html>
- Sebastian Markbåge، «Higher-order Components»، GitHub Gist. مسودة مبكرة للفكرة. <https://gist.github.com/sebmarkbage/ef0bf1f338a7182b6775>
- توثيق React (القديم)، «Introducing Hooks». <https://legacy.reactjs.org/docs/hooks-intro.html>
- توثيق React، «Reusing Logic with Custom Hooks». <https://react.dev/learn/reusing-logic-with-custom-hooks>
- توثيق React Redux، «connect()». <https://react-redux.js.org/api/connect>
- Lydia Hallie وAddy Osmani، «HOC Pattern»، في *Learning Patterns*، patterns.dev.
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. نمط Decorator.
- ويكيبيديا، «Higher-order function». <https://en.wikipedia.org/wiki/Higher-order_function>
