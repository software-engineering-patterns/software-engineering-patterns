---
title: خصائص العرض
slug: خصائص-العرض
category: user-interface
kind: pattern
summary: يشارك مكوّن حالته وسلوكه باستدعاء خاصية دالة تعيد الترميز المراد عرضه، فيقرر المستدعي شكل المخرجات.
aliases:
  - خصائص العرض
  - خاصية العرض
  - الدالة بوصفها ابنًا
  - Render Props
  - Render Prop
  - Function as Child
  - Children as a Function
tags:
  - react
  - components
  - composition
  - inversion-of-control
related:
  - المكوّن-عالي-الرتبة
  - المكوّنات-المركّبة
  - مكوّنات-الحاوية-والعرض
  - الدالة-عالية-الرتبة
  - عكس-التحكم
  - طريقة-القالب
  - الاستراتيجية
  - الإغلاق
---
# خصائص العرض

## ملخص

خاصية العرض خاصية قيمتها دالة تعيد واجهة مستخدم. ويستدعي مكوّن يملك حالة أو سلوكًا ما (مؤقت، أو موضع الفأرة، أو جلب، أو تحديد) تلك الدالة بحالته الحالية ويعرض ما يعود. يوفر المكوّن المنطق؛ ويوفر المستدعي الترميز. نشر Michael Jackson التقنية عام 2017، وأعطاها توثيق React لاحقًا صفحة خاصة، وأصبحت البديل الرئيسي للمكونات عالية الرتبة حتى تولّت الخطافات معظم استخداماتها.

## أسماء أخرى

خاصية العرض (Render Prop)، والدالة بوصفها ابنًا (Function as Child)، والأبناء بوصفهم دالة (Children as a Function). يصف الاسمان الأخيران المتغير الشائع حيث تُمرر الدالة بوصفها `children` بدلًا من خاصية اسمها `render`.

## الغرض

مشاركة المنطق ذي الحالة بين المكونات بإعطاء المستدعي مدخلًا دالّيًا إلى العرض، فيُعاد استخدام المنطق بينما يحتفظ المستدعي بالتحكم الكامل في المخرجات.

## المشكلة

تأمل مسار الدفع في موقع تذاكر. حين يختار عميل مقاعد لحفل، تُحجز المقاعد عشر دقائق. ويظهر الحجز في ثلاثة أماكن، ويبدو كلٌّ منها مختلفًا. تُظهر ترويسة الموقع حبة صغيرة: «المقاعد محجوزة 8:42». وتُظهر صفحة الدفع شريط تقدم يحمرّ تحت دقيقة واحدة، إضافة إلى زر «تحتاج وقتًا أطول؟» يمدد الحجز مرة واحدة. ولا تُظهر خريطة المقاعد شيئًا حتى ينتهي الحجز، وعندها تغطيها «انتهى حجزك. اختر المقاعد مجددًا.»

تحتاج الثلاثة المنطق نفسه: حساب الوقت المتبقي من انتهاء يوفره الخادم، والتكتكة كل ثانية، والتوقف عن التكتكة حين يُفك المكوّن، واستدعاء نقطة التمديد والتقاط الانتهاء الجديد، وإعلان الانتهاء مرة واحدة بالضبط. كتابة ذلك ثلاث مرات تدعو ثلاث علل مختلفة قليلًا: واحدة تسرّب فاصلًا زمنيًا، وواحدة تنحرف لأنها تعد التكتكات بدلًا من المقارنة بالساعة، وواحدة تطلق استدعاء الانتهاء مرتين.

تستطيع بناء مكوّن `HoldTimer` بخصائص لكل متغير مرئي (`variant="pill" | "bar" | "overlay"`)، لكن كل موضع جديد سيعني متغيرًا آخر وفرعًا آخر داخل المكوّن المشترك. وتستطيع كتابة [المكوّن عالي الرتبة](../المكوّن-عالي-الرتبة/) `withHoldTimer`، لكن حينها تصل قيم المؤقت خصائصَ محقونة من الخارج، ولا يستطيع الأب بسهولة تمرير معرّف حجز لكل نسخة، وقد يتصادم الاسمان `remainingMs` و`extend` مع خصائص يملكها المكوّن أصلًا. ما تريده مشاركة منطق التكتكة وترك كل بكسل للمستدعي.

## السياق والقوى المؤثرة

- **يتكرر المنطق، ولا يتكرر الترميز.** تحتاج آلة الحالة نفسها مرئيات مختلفة جدًا في أماكن مختلفة.
- **ينبغي ألا ينمو المكوّن المشترك متغيرًا لكل استخدام.** كل خيار تخطيط جديد داخله فرع تصونه إلى الأبد.
- **يحتاج المستدعون القيم، لا عنصر واجهة منتهيًا.** يريدون `remainingMs` و`extend` لبناء واجهتهم الخاصة.
- **يختلف الضبط لكل نسخة.** لكل حجز معرّفه وانتهاؤه الخاص، وينبغي أن يكونا خصائص عادية، لا ضبط HOC.
- **تدفق البيانات الصريح قيّم.** تريد أن ترى، في موضع الاستدعاء، من أين تأتي `remainingMs`.
- **للتداخل كلفة.** تنتج عدة مكونات خاصية عرض مستخدمة معًا JSX «هرم استدعاءات راجعة» عميق الإزاحة.

## الحل

ابنِ مكوّنًا يملك المنطق ولا يعرض شيئًا خاصًا به. بدلًا من ذلك، يقبل خاصية دالة ويستدعيها بحالته.

المشاركون:

- **مكوّن خاصية العرض (مزوّد المنطق)**: يحمل الحالة، ويشغّل الآثار، ويكشف كائنًا صغيرًا منمّطًا من القيم والإجراءات. وتعيد دالة عرضه `props.children(state)` أو `props.render(state)`.
- **دالة العرض (ترميز المستدعي)**: دالة من كائن الحالة ذاك إلى واجهة مستخدم. تُكتب عادةً مضمّنة في موضع الاستدعاء، بوصفها [إغلاقًا](https://en.wikipedia.org/wiki/Closure_(computer_programming)) على خصائص المستدعي وحالته الخاصة.
- **كائن الحالة**: العقد بين الاثنين. أبقِه صغيرًا ومستقرًا: القيم التي يحتاجها المستدعي للرسم، إضافة إلى الدوال التي يجوز له استدعاؤها.

هذا [عكس التحكم](https://en.wikipedia.org/wiki/Inversion_of_control) عند خطوة العرض. يستدعي المكوّن المشترك كود المستدعي عند نقطة واحدة بالضبط، «اعرض هذا الآن»، تمامًا كما يؤجل [طريقة القالب](../طريقة-القالب/) خطوة واحدة إلى صنف فرعي، إلا أن الخطوة المؤجلة دالة تُمرر وقت التشغيل، ما يجعلها أقرب إلى [الاستراتيجية](../الاستراتيجية/).

## البنية

```mermaid
sequenceDiagram
    participant Parent as CheckoutPage
    participant Timer as HoldTimer
    participant Fn as Render function
    Parent->>Timer: render with holdId, expiresAt, children
    loop every second
        Timer->>Timer: recompute remainingMs
        Timer->>Fn: children({ remainingMs, expired, extend })
        Fn-->>Timer: progress bar markup
    end
    Fn->>Timer: extend() on button click
    Timer->>Timer: update expiresAt from server
```

يعرض الأب `HoldTimer` بخصائص عادية ودالة مضمّنة أبناءً. وكل ثانية، يعيد المؤقت حساب حالته ويستدعي الدالة، التي تعيد أي ترميز يريده الأب. وحين ينقر المستخدم «تحتاج وقتًا أطول؟»، يستدعي ترميز الأب `extend`، التي وفرها المؤقت؛ ويتحدث المؤقت إلى الخادم ويحدّث حالته الخاصة، ويعكس الاستدعاء التالي للدالة الانتهاء الجديد.

## مثال

يملك مكوّن خاصية العرض كل منطق التوقيت.

```tsx
import { useEffect, useRef, useState, type ReactNode } from "react";

export interface HoldState {
  remainingMs: number;
  expired: boolean;
  canExtend: boolean;
  extending: boolean;
  extend: () => Promise<void>;
}

interface HoldTimerProps {
  holdId: string;
  expiresAt: Date;
  onExpire?: () => void;
  children: (hold: HoldState) => ReactNode;
}

export function HoldTimer({ holdId, expiresAt: initialExpiry, onExpire, children }: HoldTimerProps) {
  const [expiresAt, setExpiresAt] = useState(initialExpiry);
  const [now, setNow] = useState(() => Date.now());
  const [extended, setExtended] = useState(false);
  const [extending, setExtending] = useState(false);
  const expiredNotified = useRef(false);

  const remainingMs = Math.max(0, expiresAt.getTime() - now);
  const expired = remainingMs === 0;

  useEffect(() => {
    if (expired) return;
    const id = setInterval(() => setNow(Date.now()), 1_000); // compare with the clock, never count ticks
    return () => clearInterval(id);
  }, [expired]);

  useEffect(() => {
    if (expired && !expiredNotified.current) {
      expiredNotified.current = true;
      onExpire?.();
    }
  }, [expired, onExpire]);

  const extend = async () => {
    if (extended || expired) return;
    setExtending(true);
    try {
      const res = await fetch(`/api/holds/${holdId}/extend`, { method: "POST" });
      if (!res.ok) throw new Error(`Extend failed: HTTP ${res.status}`);
      const body = (await res.json()) as { expiresAt: string };
      setExpiresAt(new Date(body.expiresAt));
      setExtended(true);
    } finally {
      setExtending(false);
    }
  };

  return <>{children({ remainingMs, expired, canExtend: !extended && !expired, extending, extend })}</>;
}

export const formatClock = (ms: number) => {
  const total = Math.ceil(ms / 1_000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};
```

ثلاثة مستدعين، وثلاثة أشكال، وتنفيذ واحد. حبة الترويسة:

```tsx
export function HeaderHoldPill({ hold }: { hold: { id: string; expiresAt: Date } }) {
  return (
    <HoldTimer holdId={hold.id} expiresAt={hold.expiresAt}>
      {({ remainingMs, expired }) =>
        expired ? null : <span className="pill">Seats held {formatClock(remainingMs)}</span>
      }
    </HoldTimer>
  );
}
```

صفحة الدفع، بشريط تقدم وزر التمديد:

```tsx
const HOLD_MS = 10 * 60 * 1_000;

export function CheckoutHoldBanner({ hold, onExpire }: { hold: { id: string; expiresAt: Date }; onExpire: () => void }) {
  return (
    <HoldTimer holdId={hold.id} expiresAt={hold.expiresAt} onExpire={onExpire}>
      {({ remainingMs, expired, canExtend, extending, extend }) => (
        <div className={remainingMs < 60_000 ? "hold hold--urgent" : "hold"}>
          <progress max={HOLD_MS} value={remainingMs} aria-label="Time left to complete checkout" />
          <span>{expired ? "Hold expired" : `${formatClock(remainingMs)} left`}</span>
          {canExtend && (
            <button onClick={() => void extend()} disabled={extending}>
              {extending ? "Extending..." : "Need more time?"}
            </button>
          )}
        </div>
      )}
    </HoldTimer>
  );
}
```

وغطاء خريطة المقاعد، الذي لا يهتم إلا بالانتهاء ويُغلق على خاصيته `onReset` الخاصة:

```tsx
export function SeatMapHoldGuard({ hold, onReset, children }: {
  hold: { id: string; expiresAt: Date };
  onReset: () => void;
  children: ReactNode;
}) {
  return (
    <HoldTimer holdId={hold.id} expiresAt={hold.expiresAt}>
      {({ expired }) => (
        <div className="seat-map">
          {children}
          {expired && (
            <div role="alertdialog" className="overlay">
              <p>Your hold expired. Choose seats again.</p>
              <button onClick={onReset}>Start over</button>
            </div>
          )}
        </div>
      )}
    </HoldTimer>
  );
}
```

نسخة الخطاف المخصص من المنطق نفسه، `useHold(holdId, expiresAt)` التي تعيد `HoldState`، ستدع كل مستدعٍ يكتب `const hold = useHold(...)` ويتخطى التداخل. وفي الكود الجديد هذا عادةً الخيار الأفضل. وتبقى صيغة خاصية العرض مفيدة حين يحتاج المنطق العيش في الشجرة، مثلًا لعرض حد، أو تحديد نطاق سياق، أو الاستخدام من كود لا يستطيع استدعاء الخطافات.

## متى تستخدمه

- تحتاج عدة أماكن المنطق ذا الحالة نفسه بترميز مختلف تمامًا.
- ينبغي أن يرى المستدعي، في موضع الاستدعاء، أي القيم يستخدم ومن أين تأتي.
- يجب أن يجلس المنطق المشترك في شجرة المكونات، مثلًا لتوفير سياق للمخرجات المعروضة، أو قياس عقدة DOM، أو عرض بوابة.
- تكتب مكتبة يجب أن تدعم مكونات الأصناف أو مستدعين لا يستطيعون استخدام الخطافات.
- تريد ضبطًا لكل نسخة عبر خصائص عادية بدلًا من وسائط مصنع HOC.

## متى لا تستخدمه

- في مكونات الدوال حيث يستطيع خطاف مخصص إعادة الحالة نفسها. يتجنب الخطاف مكوّنًا إضافيًا وJSX المتداخل.
- حين ستُداخل ثلاثة مكونات خاصية عرض أو أكثر. يضر هرم الإزاحة بالقابلية للقراءة؛ ادمجها في خطاف أو مكوّن مركّب واحد.
- حين يعرض المستدعي دائمًا الشيء نفسه. حينها يكون مكوّن عادي بخصائص أبسط.
- لمجموعة مترابطة من المكونات الفرعية تتشارك حالة ضمنية، مثل الألسنة أو القوائم. تعبّر [المكوّنات المركّبة](../المكوّنات-المركّبة/) عن ذلك بشكل أطبع.
- في المسارات الساخنة حيث تُبطل الدالة المضمّنة تذكير ابن نقي وتكون العروض الإضافية قابلة للقياس.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يتحكم المستدعي في كل بكسل من المخرجات | تنتج خصائص العرض المتداخلة JSX عميقًا صعب القراءة |
| تدفق البيانات صريح في موضع الاستدعاء، بلا خصائص محقونة مخفية | الدوال المضمّنة جديدة مع كل عرض، ما يُبطل `React.memo` على الأبناء |
| لا تصادمات أسماء خصائص، بخلاف المكونات عالية الرتبة المكدّسة | لا يمكن بسهولة استخدام المكوّن المشترك خارج العرض، مثلًا في معالج حدث |
| ضبط لكل نسخة عبر خصائص عادية | تغطي الخطافات الآن معظم الأرض نفسها بمراسم أقل |
| يعمل مع مكونات الأصناف وفي الشجرة (الحدود، والبوابات، والسياق) | شكل كائن الحالة واجهة برمجية يجب أن تبقيها مستقرة |

التوتر المحوري بين المرونة والقابلية للقراءة. تعطي خصائص العرض المستدعي تحكمًا كاملًا وتجعل تدفق البيانات مرئيًا، وهذا تحسين حقيقي على [المكوّن عالي الرتبة](../المكوّن-عالي-الرتبة/). لكن كل خاصية عرض تضيف مستوى إزاحة وإغلاقًا، ويصبح دمج عدة منها هرمًا بسرعة. وحلّت الخطافات معظم هذا لمكونات الدوال بتركك تستدعي المنطق مباشرة. احتفظ بخصائص العرض للحالات التي يحتاج فيها الجزء المشترك فعلًا أن يكون مكوّنًا في الشجرة.

## ملاحظات التنفيذ

- **اختر عرفًا واحدًا.** استخدم إما `children` دالةً أو خاصية اسمها `render`، والتزم بها عبر قاعدة الكود. تُقرأ `children` أفضل في JSX؛ وتسمح الخاصية المسمّاة بعدة خانات عرض، مثل `renderItem` و`renderEmpty`.
- **نمّط دالة العرض بصرامة.** يعطي `children: (state: HoldState) => ReactNode` المستدعين إكمالًا تلقائيًا كاملًا ويمنعهم من تمرير عناصر عادية خطأً.
- **أبقِ كائن الحالة صغيرًا.** اكشف القيم والإجراءات، لا دوال ضبط للحالة الداخلية. كلما صغر العقد، زادت حريتك في تغيير التنفيذ.
- **انتبه لـ`PureComponent` و`React.memo`.** خاصية العرض المعرّفة مضمّنة دالة جديدة مع كل عرض، فيعيد مكوّن خاصية عرض مُذكّر العرض على أي حال. عرّف الدالة مرة إن كان ذلك مهمًا.
- **استخدم الساعة، لا عدد التكتكات.** ينبغي لأي مكوّن مؤقت إعادة الحساب من `Date.now()`، لأن الفواصل الزمنية تنحرف وتتوقف في الألسنة الخلفية.
- **اختبر عبر دالة العرض.** اعرض المكوّن بدالة تلتقط الحالة التي تستقبلها، ثم أكّد على تلك الحالة مع تقدم الوقت تحت مؤقتات مزيفة.

## استخدامات معروفة

- كشفت واجهة Context البرمجية في React، كما قُدمت في React 16.3، `<Context.Consumer>`، الذي يأخذ دالة ابنًا له.
- دعم React Router في الإصدارين 4 و5 خاصيتي الدالة `render` و`children` على `<Route>`.
- يقبل مكوّن `<Formik>` في Formik دالة أبناءً تستقبل حالة النموذج ومعالجاته.
- بُنيت Downshift، مكتبة إكمال تلقائي سهلة الوصول، حول خاصية عرض قبل إضافة الخطافات.
- استخدمت React Motion وreact-virtualized خصائص العرض لتدع المستدعين يرسمون بنودًا متحركة أو افتراضية.

## أنماط ذات صلة

- [المكوّن عالي الرتبة](../المكوّن-عالي-الرتبة/): تقنية إعادة الاستخدام الأخرى ما قبل الخطافات؛ تحقن الخصائص من الخارج حيث تدع خصائص العرض المستدعي يسحبها إليه.
- [المكوّنات المركّبة](../المكوّنات-المركّبة/): تشارك حالة ضمنية بين عدة أبناء متعاونين بدلًا من تمرير الحالة إلى دالة واحدة.
- [مكوّنات الحاوية والعرض](../مكوّنات-الحاوية-والعرض/): مكوّن خاصية العرض حاوية يُختار جزؤها العرضي لكل موضع استدعاء.
- [الدالة عالية الرتبة](../الدالة-عالية-الرتبة/): مكوّن خاصية العرض مكوّن يأخذ دالة.
- [عكس التحكم](../عكس-التحكم/): يستدعي المكوّن المشترك كود المستدعي، لا العكس.
- [طريقة القالب](../طريقة-القالب/) و[الاستراتيجية](../الاستراتيجية/): السلفان القائمان على الأصناف لـ«أجّل خطوة واحدة إلى شخص آخر».
- [الإغلاق](../الإغلاق/): تُغلق دالة العرض على خصائص المستدعي، وهذا ما يجعل الاستخدام المضمّن مريحًا جدًا.

## المراجع وقراءات إضافية

- توثيق React (القديم)، «Render Props». <https://legacy.reactjs.org/docs/render-props.html>
- Michael Jackson، «Use a Render Prop!»، مدونة React Training، 2017.
- توثيق React، «Reusing Logic with Custom Hooks». <https://react.dev/learn/reusing-logic-with-custom-hooks>
- توثيق React (القديم)، «Introducing Hooks». <https://legacy.reactjs.org/docs/hooks-intro.html>
- Kent C. Dodds، «Inversion of Control»، kentcdodds.com. <https://kentcdodds.com/blog/inversion-of-control>
- Lydia Hallie وAddy Osmani، «Render Props Pattern»، في *Learning Patterns*، patterns.dev.
- توثيق Formik، «<Formik />». <https://formik.org/docs/api/formik>
- مستودع Downshift على GitHub. <https://github.com/downshift-js/downshift>
- ويكيبيديا، «Inversion of control». <https://en.wikipedia.org/wiki/Inversion_of_control>
