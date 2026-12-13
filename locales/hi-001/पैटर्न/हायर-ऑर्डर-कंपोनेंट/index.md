---
title: हायर-ऑर्डर कंपोनेंट
slug: हायर-ऑर्डर-कंपोनेंट
category: user-interface
kind: pattern
summary: एक फ़ंक्शन जो एक घटक लेता है और एक नया घटक लौटाता है जो इसे लपेटता है, मूल को बदले बिना डेटा, व्यवहार, या जाँचें जोड़ता है।
aliases:
  - हायर-ऑर्डर कंपोनेंट
  - उच्च-क्रम घटक
  - एचओसी
  - कंपोनेंट एन्हांसर
  - Higher-Order Component
  - HOC
  - Component Enhancer
tags:
  - react
  - components
  - composition
  - code-reuse
related:
  - हायर-ऑर्डर-फ़ंक्शन
  - डेकोरेटर
  - रेंडर-प्रॉप्स
  - कंटेनर-प्रेज़ेंटेशनल-कंपोनेंट
  - प्रोवाइडर
  - मिक्सिन
  - फ़ंक्शन-कंपोज़िशन
---
# हायर-ऑर्डर कंपोनेंट

## सारांश

एक higher-order component (HOC) एक फ़ंक्शन है जो एक घटक लेता है और एक नया घटक लौटाता है। लौटाया घटक मूल को render करता है, आमतौर पर inject किए अतिरिक्त props के साथ, और इसके इर्द-गिर्द व्यवहार जोड़ सकता है: साझा डेटा पढ़ना, अनुमतियाँ जाँचना, analytics ट्रैक करना, या त्रुटियाँ पकड़ना। विचार UI घटकों पर लागू [higher-order function](https://en.wikipedia.org/wiki/Higher-order_function) है। HOCs 2015 से 2019 में hooks के आने तक React class घटकों के बीच तर्क साझा करने का मुख्य तरीक़ा थे, और आप अभी भी उनसे libraries और पुराने codebases में मिलते हैं।

## अन्य नाम

एचओसी (HOC), कंपोनेंट एन्हांसर (Component Enhancer), Wrapper Component। कुछ libraries एक configured HOC factory को एक “enhancer” या एक “connector” कहती हैं।

## उद्देश्य

घटकों को एक फ़ंक्शन में लपेटकर cross-cutting घटक तर्क का फिर से उपयोग करें, ताकि तर्क एक जगह रहे और लपेटे घटक इससे अनजान रहें कि उनके अतिरिक्त props कैसे प्राप्त हुए।

## समस्या

एक online store के आंतरिक support उपकरण पर विचार करें। support agents एक दर्जन panels देखते हैं: order lookup, refund जारी करना, पता सुधार, खाता नोट्स, धोखाधड़ी flags। हर panel को वही तीन चीज़ें चाहिए। इसे signed-in agent चाहिए। इसे स्वयं को छिपाना चाहिए, या एक “आपके पास पहुँच नहीं” संदेश दिखाना चाहिए, जब तक agent के पास `refunds:issue` जैसी एक विशिष्ट अनुमति न हो। और इसे mount होने पर panel नाम के साथ tagged एक “panel viewed” analytics event भेजना चाहिए।

पहले संस्करण में हर panel यह स्वयं करता है। हर एक session पढ़ता है, थोड़े अलग कोड से अनुमति जाँचता है, और अपने effect में analytics event चलाता है। फिर security माँगती है कि अनुमति इनकारों को log किया जाए। product हर analytics event पर एक नई नामकरण योजना का पालन करने के लिए panel नाम माँगता है। बारह panels को वही संपादन चाहिए, और उनमें से दो इसे ग़लत करते हैं।

class-घटक युग में इसे साझा करने का कोई साफ़ तरीक़ा नहीं था। React के शुरुआती `createClass` mixins कई स्रोतों को एक ही घटक की state और lifecycle methods में लिखने देते थे, जिससे नाम टकराव और छिपी निर्भरताएँ होती थीं; React टीम ने अंततः लोगों को दूर करने के लिए “Mixins Considered Harmful” प्रकाशित किया। एक साझा base panel class से inheritance ने हर panel को एक पदानुक्रम से बाँध दिया। आप जो चाहते हैं वह है “इस panel को `refunds:issue` चाहिए” एक बार, घोषणात्मक रूप से कहने का एक तरीक़ा, और जाँच, logging, और session wiring को इसके इर्द-गिर्द होने देना।

## संदर्भ और प्रभावी कारक

- **एक ही चिंता कई घटकों में दिखती है।** प्रमाणीकरण, अनुमतियाँ, analytics, feature flags, और डेटा subscriptions सुविधाओं को काटते हैं।
- **घटकों को केंद्रित रहना चाहिए।** एक refund form refunds के बारे में होना चाहिए, session plumbing के बारे में नहीं।
- **रचना inheritance से बेहतर है।** React में जान-बूझकर कोई घटक inheritance कहानी नहीं, और [mixins](https://en.wikipedia.org/wiki/Mixin) नाज़ुक साबित हुए।
- **type सुरक्षा मायने रखती है।** inject किए props को बाहरी घटक के prop प्रकार से ग़ायब होना चाहिए, वरना callers से ऐसे props माँगे जाएँगे जो वे नहीं दे सकते।
- **wrappers call site पर अदृश्य हैं।** HOC जो कुछ भी करता है वह घटक render करने वाले कोड से छिपा है, जो मदद भी करता है और चोट भी।
- **hooks अब मौजूद हैं।** function घटकों में, एक custom hook आमतौर पर कम परोक्षता के साथ वही समस्या हल करता है।

## समाधान

एक फ़ंक्शन लिखें जो एक घटक प्राप्त करता है और एक नया लौटाता है।

```text
enhance: (Wrapped: Component<P>) => Component<P minus injected props>
```

प्रतिभागी हैं:

- **लपेटा घटक**: मूल घटक। यह अपनी ज़रूरत के props घोषित करता है, उन सहित जिन्हें HOC inject करेगा, और HOC के बारे में कुछ नहीं जानता।
- **Higher-order component**: फ़ंक्शन। यह एक आंतरिक घटक परिभाषित करता और लौटाता है जो अतिरिक्त डेटा प्राप्त करता है (context, एक store, या एक subscription से), तय करता है कि render करना है या नहीं और कैसे, और लपेटे घटक को इसके अपने props और inject किए props के साथ render करता है।
- **संवर्धित घटक**: लौटाया घटक। callers इसे किसी दूसरे की तरह render करते हैं, केवल वे props पास करते हुए जो HOC नहीं देता।
- **HOC factory** (वैकल्पिक): एक फ़ंक्शन जो configuration लेता है और एक HOC लौटाता है, जैसे `withPermission("refunds:issue")`। यह HOCs को configure और फिर रचित होने देता है।

HOCs को समझदार रखने वाले नियम सीधे React दस्तावेज़ीकरण से आते हैं: लपेटे घटक को न बदलें, असंबंधित props आगे पास करें, debugging के लिए एक display नाम सेट करें, और HOCs को render के बाहर लागू करें ताकि घटक पहचान स्थिर रहे।

एक HOC [डेकोरेटर](../डेकोरेटर/) पैटर्न का UI रूप है: यह interface (एक घटक) रखता है, इसके एक instance को लपेटता है, और सौंपने से पहले या बाद में व्यवहार जोड़ता है।

## संरचना

```mermaid
flowchart LR
    Caller["Caller renders SecureRefundPanel with orderId"] --> U[withCurrentAgent]
    U --> A[withPermission]
    A --> T[withPanelTracking]
    T --> W[RefundPanel]
    Ctx[(Session context)] -.-> U
    Analytics[(Analytics client)] -.-> T
```

हर HOC घटक के चारों ओर एक परत जोड़ता है। caller सबसे बाहरी संवर्धित घटक render करता है और केवल `orderId` पास करता है। `withCurrentAgent` session पढ़ता है और `agent` inject करता है। `withPermission` agent की अनुमतियाँ जाँचता है और ज़रूरत पड़ने पर panel के बजाय एक इनकार render करता है। `withPanelTracking` analytics event चलाता है, और क्योंकि यह अनुमति जाँच के अंदर बैठता है, यह केवल अनुमत views गिनता है। सबसे अंदरूनी `RefundPanel` `orderId` और `agent` प्राप्त करता है और form render करता है।

## उदाहरण

session और analytics टुकड़े app में कहीं और मौजूद माने गए हैं।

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

पहला HOC signed-in agent inject करता है। इसका output प्रकार props से `agent` हटाता है, इसलिए callers से कभी इसकी माँग नहीं की जाती।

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

दूसरा एक factory है: इसे एक अनुमति के साथ configure करें, एक HOC वापस पाएँ। इसे अपने बाहर की परत से `agent` चाहिए, इसलिए यह `agent` को अपने props में रखता है।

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

लपेटा घटक सामान्य है। यह घोषित करता है कि इसे क्या चाहिए और अपना एक काम करता है।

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

हर दूसरे panel को अब एक पंक्ति में वही उपचार मिलता है, और अनुमति logging में एक बदलाव ठीक एक फ़ंक्शन में होता है।

तुलना के लिए, एक hooks-प्रथम codebase में वही व्यवहार ऐसा दिखता है। यह छोटा और type करने में आसान है, यही कारण है कि नया कोड आमतौर पर इसे प्राथमिकता देता है।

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

hook जो नहीं कर सकता वह है बाहर से तय करना कि घटक को बिल्कुल render नहीं होना चाहिए। घटक को hook बुलाना और स्वयं `allowed` पर शाखा करनी होती है। rendering में डेटा देने के बजाय rendering को लपेटने की वह क्षमता वहाँ है जहाँ HOCs अभी भी अपनी उपयोगिता अर्जित करते हैं।

## कब उपयोग करें

- आपको स्वयं rendering को लपेटना है: एक घटक को एक अनुमति या feature flag के पीछे संरक्षित करना, एक error boundary जोड़ना, या एक fallback बदलना।
- आप class घटकों के साथ काम कर रहे हैं, जो hooks नहीं बुला सकते।
- एक library को ऐसे घटकों को संवर्धित करना है जिनका वह स्वामी नहीं, उदाहरण के लिए उन्हें एक store से जोड़कर या अनुवाद inject करके।
- वही configured संवर्धन कई घटकों पर लागू होता है, और इसे `export default withX(Component)` के रूप में व्यक्त करना स्पष्ट पढ़ता है।
- आप चाहते हैं कि लपेटा घटक testing के लिए props का एक शुद्ध फ़ंक्शन रहे, संवर्धन केवल export पर लागू हो।

## कब उपयोग न करें

- नए function-घटक कोड में जहाँ एक custom hook वही डेटा देता है। hooks wrapper परतों से बचते हैं और type करने में सरल हैं।
- जब caller को चुनना चाहिए कि साझा डेटा के साथ क्या render करना है। [रेंडर प्रॉप्स](../रेंडर-प्रॉप्स/) या एक hook caller को वह नियंत्रण देता है; एक HOC उनके लिए तय करता है।
- जब आप दो या तीन से अधिक HOCs ढेर करेंगे। prop-नाम टकराव और घटक tree में “wrapper hell” लाभ से भारी हैं।
- जब inject किए prop नाम उन props से टकरा सकते हैं जो घटक पहले से उपयोग करता है। HOCs props को चुपचाप मिलाते हैं।
- ऐसे डेटा के लिए जिसकी कई वंशजों को ज़रूरत है। एक [प्रोवाइडर](../प्रोवाइडर/) हर उपभोक्ता को लपेटने के बजाय इसे एक बार साझा करता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| cross-cutting तर्क एक फ़ंक्शन में रहता है | inject किए props call site पर अदृश्य हैं, इसलिए डेटा “कहीं से नहीं” दिखता है |
| class और function घटकों दोनों के साथ काम करता है | अलग HOCs के props टकरा सकते हैं और चुपचाप एक-दूसरे को अधिलेखित कर सकते हैं |
| rendering को लपेट सकता है: output को संरक्षित, बदल, या सजा सकता है | हर HOC घटक tree और stack traces में एक परत जोड़ता है |
| लपेटे घटक सरल और HOC के बिना परखने योग्य रहते हैं | TypeScript में generic HOCs को सही ढंग से type करने के लिए `Omit` और casts चाहिए |
| factories के ज़रिए configure करने योग्य और nesting से रचना योग्य | static methods और refs अतिरिक्त काम के बिना पास नहीं होते |

केंद्रीय तनाव encapsulation और दृश्यता के बीच है। एक HOC अपनी यांत्रिकी पूरी तरह छिपाता है, ठीक यही इसे आकर्षक बनाता है: लपेटा घटक कभी session या analytics client नहीं देखता। लेकिन वही छिपाव यह बताना कठिन बनाता है कि एक prop कहाँ से आया, और जब तीन HOCs हर एक props inject करते हैं, तो टकराव चुप होते हैं। hooks ने 2019 में साझा तर्क को उपयोग के बिंदु पर स्पष्ट बनाकर संतुलन बदला। आज एक HOC तब उपयोग करें जब आपको नियंत्रित करना हो कि एक घटक render होता है या नहीं और कैसे, केवल इसे डेटा देने के लिए नहीं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **कभी render के अंदर एक HOC न बुलाएँ।** एक render फ़ंक्शन के अंदर `const Enhanced = withX(Component)` हर render पर एक नया घटक प्रकार बनाता है, इसलिए React subtree को unmount और फिर से mount करता है और इसकी state खो जाती है।
- **इनपुट को न बदलें।** `Wrapped.prototype` या इसके lifecycle methods को patch करना तब टूटता है जब दो HOCs एक ही method patch करते हैं। इसके बजाय लपेटें।
- **`displayName` सेट करें।** React DevTools में `withPermission(refunds:issue)(RefundPanel)` अनाम wrappers की एक पंक्ति से debug करने में कहीं आसान है।
- **ज़रूरत पड़ने पर refs अग्रेषित करें।** संवर्धित घटक पर एक ref wrapper की ओर इशारा करता है, आंतरिक घटक की ओर नहीं। पुराने React में `forwardRef` उपयोग करें, या React 19 में `ref` को एक नियमित prop के रूप में पास करें।
- **statics को जान-बूझकर ऊपर उठाएँ।** एक class घटक के static सदस्य wrapper में कॉपी नहीं होते। `hoist-non-react-statics` package इसी के लिए मौजूद है।
- **क्रम मायने रखता है।** HOCs अंदर से बाहर की ओर रचित होते हैं। एक अनुमति जाँच जिसे `agent` चाहिए उसे `agent` inject करने वाले HOC के अंदर लागू किया जाना चाहिए। एक छोटा `compose` helper ([फ़ंक्शन कंपोज़िशन](../फ़ंक्शन-कंपोज़िशन/) देखें) क्रम को स्पष्ट बनाता है।
- **टुकड़ों को अलग से परखें।** लपेटे घटक को सादे props से परखें, और हर HOC को एक तुच्छ घटक लपेटकर परखें जो अपने props render करता है।

## ज्ञात उपयोग

- रिएक्ट Redux का `connect` सबसे प्रसिद्ध HOC है: `connect(mapState, mapDispatch)(Component)` store को subscribe किया एक घटक लौटाता है।
- रिएक्ट Router संस्करण 5 तक route props inject करने के लिए `withRouter` प्रदान करता था।
- रिले का `createFragmentContainer` hooks-पूर्व API में घटकों को उनकी डेटा आवश्यकताओं के साथ लपेटता था।
- रिएक्ट का अपना `React.memo` एक घटक लेता है और एक memoized घटक लौटाता है, जो HOC-आकार का है।
- कई अंतर्राष्ट्रीयकरण, theming, और analytics libraries hooks के साथ `withTranslation`, `withTheme`, या `withTracking` wrappers देती थीं।

## संबंधित पैटर्न

- [हायर-ऑर्डर फ़ंक्शन](../हायर-ऑर्डर-फ़ंक्शन/): वह functional-programming विचार जिसे एक HOC घटकों पर लागू करता है।
- [डेकोरेटर](../डेकोरेटर/): वह object-oriented पैटर्न जिसे एक HOC दर्पण करता है: वही interface, लपेटा व्यवहार।
- [रेंडर प्रॉप्स](../रेंडर-प्रॉप्स/): विकल्प जहाँ caller एक rendering फ़ंक्शन देता है और output का नियंत्रण रखता है।
- [कंटेनर-प्रेज़ेंटेशनल कंपोनेंट](../कंटेनर-प्रेज़ेंटेशनल-कंपोनेंट/): `connect` जैसे HOCs स्वचालित रूप से containers उत्पन्न करते हैं।
- [प्रोवाइडर](../प्रोवाइडर/): HOCs अक्सर एक provider के context से पढ़ते हैं और मान को props के रूप में inject करते हैं।
- [मिक्सिन](../मिक्सिन/): वह दृष्टिकोण जिसे React ने HOCs के पक्ष में छोड़ा।
- [फ़ंक्शन कंपोज़िशन](../फ़ंक्शन-कंपोज़िशन/): कई HOCs एक enhancer में कैसे मिलते हैं।

## संदर्भ और आगे पढ़ने के लिए

- React दस्तावेज़ीकरण (legacy), “Higher-Order Components”। <https://legacy.reactjs.org/docs/higher-order-components.html>
- Dan Abramov, “Mixins Considered Harmful”, React blog, जुलाई 2016। <https://legacy.reactjs.org/blog/2016/07/13/mixins-considered-harmful.html>
- Sebastian Markbåge, “Higher-order Components”, GitHub Gist। विचार का एक प्रारंभिक रेखाचित्र। <https://gist.github.com/sebmarkbage/ef0bf1f338a7182b6775>
- React दस्तावेज़ीकरण (legacy), “Introducing Hooks”। <https://legacy.reactjs.org/docs/hooks-intro.html>
- React दस्तावेज़ीकरण, “Reusing Logic with Custom Hooks”। <https://react.dev/learn/reusing-logic-with-custom-hooks>
- React Redux दस्तावेज़ीकरण, “connect()”। <https://react-redux.js.org/api/connect>
- Lydia Hallie और Addy Osmani, “HOC Pattern”, *Learning Patterns* में, patterns.dev।
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Decorator पैटर्न।
- Wikipedia, “Higher-order function”। <https://en.wikipedia.org/wiki/Higher-order_function>
