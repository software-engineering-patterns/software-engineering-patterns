---
title: रेंडर प्रॉप्स
slug: रेंडर-प्रॉप्स
category: user-interface
kind: pattern
summary: एक घटक एक function prop बुलाकर अपनी state और व्यवहार साझा करता है जो render करने का markup लौटाता है, ताकि caller तय करे कि output कैसा दिखता है।
aliases:
  - रेंडर प्रॉप्स
  - रेंडर प्रॉप
  - फ़ंक्शन ऐज़ चाइल्ड
  - चिल्ड्रन ऐज़ अ फ़ंक्शन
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
  - हायर-ऑर्डर-कंपोनेंट
  - कंपाउंड-कंपोनेंट
  - कंटेनर-प्रेज़ेंटेशनल-कंपोनेंट
  - हायर-ऑर्डर-फ़ंक्शन
  - इनवर्ज़न-ऑफ़-कंट्रोल
  - टेम्पलेट-मेथड
  - स्ट्रैटेजी
  - क्लोज़र
---
# रेंडर प्रॉप्स

## सारांश

एक render prop एक prop है जिसका मान एक फ़ंक्शन है जो UI लौटाता है। एक घटक जो किसी state या व्यवहार (एक timer, एक mouse स्थिति, एक fetch, एक चयन) का स्वामी है उस फ़ंक्शन को अपनी वर्तमान state के साथ बुलाता है और जो कुछ वापस आता है उसे render करता है। घटक तर्क देता है; caller markup देता है। Michael Jackson ने 2017 में इस तकनीक को लोकप्रिय बनाया, React दस्तावेज़ीकरण ने बाद में इसे अपना एक पृष्ठ दिया, और यह hooks के इसके अधिकांश उपयोग संभालने तक higher-order components का मुख्य विकल्प बना।

## अन्य नाम

रेंडर प्रॉप (Render Prop), Function as Child, Children as a Function। अंतिम दो नाम उस आम रूपांतर का वर्णन करते हैं जहाँ फ़ंक्शन `render` नामक prop के बजाय `children` के रूप में पास किया जाता है।

## उद्देश्य

caller को rendering में एक function hook सौंपकर घटकों के बीच stateful तर्क साझा करें, ताकि तर्क का फिर से उपयोग हो जबकि caller output का पूरा नियंत्रण रखे।

## समस्या

एक ticketing site के checkout प्रवाह पर विचार करें। जब एक ग्राहक एक concert के लिए seats चुनता है, seats दस मिनट के लिए रोकी जाती हैं। hold तीन जगहों पर दिखता है, और हर एक अलग दिखता है। site header एक छोटी pill दिखाता है: “Seats held 8:42”। checkout पृष्ठ एक progress bar दिखाता है जो एक मिनट से कम पर लाल हो जाता है, साथ में एक “Need more time?” बटन जो hold को एक बार बढ़ाता है। और seat map hold समाप्त होने तक कुछ नहीं दिखाता, जिस बिंदु पर यह “Your hold expired. Choose seats again.” overlay करता है।

तीनों को वही तर्क चाहिए: एक server-प्रदत्त expiry से शेष समय की गणना करें, हर सेकंड tick करें, घटक unmount होने पर tick करना बंद करें, extend endpoint बुलाएँ और नया expiry उठाएँ, और expiry की घोषणा ठीक एक बार करें। इसे तीन बार लिखना तीन थोड़े अलग bugs आमंत्रित करता है: एक एक interval रिसाता है, एक भटकता है क्योंकि यह घड़ी से तुलना करने के बजाय ticks गिनता है, एक expiry callback दो बार चलाता है।

आप हर दृश्य रूपांतर के लिए props (`variant="pill" | "bar" | "overlay"`) के साथ एक `HoldTimer` घटक बना सकते हैं, लेकिन हर नई जगह का मतलब एक और रूपांतर और साझा घटक के अंदर एक और शाखा होगा। आप एक [हायर-ऑर्डर कंपोनेंट](../हायर-ऑर्डर-कंपोनेंट/) `withHoldTimer` लिख सकते हैं, लेकिन तब timer के मान बाहर से inject किए props के रूप में आते हैं, parent आसानी से प्रति instance एक hold ID पास नहीं कर सकता, और नाम `remainingMs` और `extend` घटक के पहले से मौजूद props से टकरा सकते हैं। आप जो चाहते हैं वह है ticking तर्क साझा करना और हर pixel caller पर छोड़ना।

## संदर्भ और प्रभावी कारक

- **तर्क दोहराता है, markup नहीं।** एक ही state machine को अलग जगहों पर बहुत अलग दृश्य चाहिए।
- **साझा घटक को प्रति उपयोग एक रूपांतर नहीं बढ़ाना चाहिए।** इसके अंदर हर नया layout विकल्प एक शाखा है जिसे आप हमेशा अनुरक्षित करते हैं।
- **callers को मान चाहिए, एक तैयार widget नहीं।** वे अपना UI बनाने के लिए `remainingMs` और `extend` चाहते हैं।
- **configuration प्रति instance भिन्न है।** हर hold का अपना ID और expiry है, जो सामान्य props होने चाहिए, HOC configuration नहीं।
- **स्पष्ट डेटा प्रवाह मूल्यवान है।** आप call site पर देखना चाहते हैं कि `remainingMs` कहाँ से आता है।
- **nesting की एक लागत है।** एक साथ उपयोग किए कई render-prop घटक गहरे indented “callback pyramid” JSX उत्पन्न करते हैं।

## समाधान

एक घटक बनाएँ जो तर्क का स्वामी है और अपना कुछ render नहीं करता। इसके बजाय, यह एक function prop स्वीकार करता है और इसे अपनी state के साथ बुलाता है।

प्रतिभागी हैं:

- **Render-prop घटक (तर्क का प्रदाता)**: state रखता है, effects चलाता है, और मानों और actions का एक छोटा, typed object उजागर करता है। इसका render method `props.children(state)` या `props.render(state)` लौटाता है।
- **Render फ़ंक्शन (caller का markup)**: उस state object से UI तक एक फ़ंक्शन। यह आमतौर पर call site पर inline लिखा जाता है, caller के अपने props और state पर एक [closure](https://en.wikipedia.org/wiki/Closure_(computer_programming)) के रूप में।
- **State object**: दोनों के बीच अनुबंध। इसे छोटा और स्थिर रखें: वे मान जिन्हें caller को बनाने के लिए चाहिए, साथ ही वे फ़ंक्शन जिन्हें यह बुला सकता है।

यह rendering चरण पर [inversion of control](https://en.wikipedia.org/wiki/Inversion_of_control) है। साझा घटक ठीक एक बिंदु पर caller के कोड में वापस कॉल करता है, “अब यह render करें”, काफ़ी हद तक जैसे एक [टेम्पलेट मेथड](../टेम्पलेट-मेथड/) एक चरण को एक subclass पर टालता है, सिवाय इसके कि टाला गया चरण run time पर पास किया एक फ़ंक्शन है, जो इसे [स्ट्रैटेजी](../स्ट्रैटेजी/) के क़रीब बनाता है।

## संरचना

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

parent सामान्य props और children के रूप में एक inline फ़ंक्शन के साथ `HoldTimer` render करता है। हर सेकंड, timer अपनी state की फिर से गणना करता है और फ़ंक्शन बुलाता है, जो parent जो भी markup चाहता है वह लौटाता है। जब उपयोगकर्ता “Need more time?” click करता है, parent का markup `extend` बुलाता है, जिसे timer ने दिया था; timer server से बात करता है और अपनी state अद्यतन करता है, और फ़ंक्शन की अगली कॉल नया expiry दर्शाती है।

## उदाहरण

render-prop घटक सारे timing तर्क का स्वामी है।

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

तीन callers, तीन रूप, एक कार्यान्वयन। header pill:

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

checkout पृष्ठ, एक progress bar और extend बटन के साथ:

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

और seat map overlay, जो केवल expiry की परवाह करता है और अपने `onReset` prop पर close करता है:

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

उसी तर्क का custom hook संस्करण, `useHold(holdId, expiresAt)` `HoldState` लौटाते हुए, हर caller को `const hold = useHold(...)` लिखने और nesting छोड़ने देगा। नए कोड में यह आमतौर पर बेहतर चुनाव है। render-prop रूप तब उपयोगी रहता है जब तर्क को tree में रहना चाहिए, उदाहरण के लिए एक boundary render करने, एक context का दायरा तय करने, या ऐसे कोड से उपयोग किए जाने के लिए जो hooks नहीं बुला सकता।

## कब उपयोग करें

- कई जगहों को पूरी तरह अलग markup के साथ वही stateful तर्क चाहिए।
- caller को call site पर देखना चाहिए कि यह कौन से मान उपयोग करता है और वे कहाँ से आते हैं।
- साझा तर्क को घटक tree में बैठना चाहिए, उदाहरण के लिए rendered output को context देने, एक DOM node मापने, या एक portal render करने के लिए।
- आप एक library लिख रहे हैं जिसे class घटकों या hooks उपयोग न कर सकने वाले callers का समर्थन करना चाहिए।
- आप HOC factory तर्कों के बजाय सामान्य props के ज़रिए प्रति-instance configuration चाहते हैं।

## कब उपयोग न करें

- function घटकों में जहाँ एक custom hook वही state लौटा सकता है। एक hook एक अतिरिक्त घटक और नेस्टेड JSX से बचाता है।
- जब आप तीन या अधिक render-prop घटक नेस्ट करेंगे। indentation pyramid पठनीयता को चोट पहुँचाता है; उन्हें एक hook या एक composite घटक में मिलाएँ।
- जब caller हमेशा एक ही चीज़ render करता है। तब props के साथ एक सामान्य घटक सरल है।
- अंतर्निहित state साझा करने वाले subcomponents के एक संबंधित समूह के लिए, जैसे tabs या menus। [कंपाउंड कंपोनेंट](../कंपाउंड-कंपोनेंट/) उसे अधिक स्वाभाविक रूप से व्यक्त करते हैं।
- hot paths में जहाँ inline फ़ंक्शन एक शुद्ध child के memoization को विफल करता है और अतिरिक्त renders मापने योग्य हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| caller output के हर pixel को नियंत्रित करता है | नेस्टेड render props गहरा, पढ़ने में कठिन JSX उत्पन्न करते हैं |
| डेटा प्रवाह call site पर स्पष्ट है, बिना छिपे inject किए props के | inline फ़ंक्शन हर render पर नए हैं, जो children पर `React.memo` को विफल करता है |
| ढेर किए HOCs के विपरीत, कोई prop-नाम टकराव नहीं | साझा घटक को rendering के बाहर आसानी से उपयोग नहीं किया जा सकता, उदाहरण के लिए एक event handler में |
| सामान्य props के ज़रिए प्रति-instance configuration | hooks अब कम औपचारिकता के साथ अधिकांश वही क्षेत्र कवर करते हैं |
| class घटकों के साथ और tree में काम करता है (boundaries, portals, context) | state object का आकार एक API है जिसे आपको स्थिर रखना चाहिए |

केंद्रीय तनाव लचीलेपन और पठनीयता के बीच है। render props caller को पूर्ण नियंत्रण देते हैं और डेटा प्रवाह को दृश्य बनाते हैं, जो [हायर-ऑर्डर कंपोनेंट](../हायर-ऑर्डर-कंपोनेंट/) पर एक वास्तविक सुधार है। लेकिन हर render prop indentation का एक स्तर और एक closure जोड़ता है, और कई को मिलाना जल्दी एक pyramid बन जाता है। hooks ने function घटकों के लिए आपको तर्क सीधे बुलाने देकर इसका अधिकांश हल किया। render props को उन मामलों के लिए रखें जहाँ साझा टुकड़े को वास्तव में tree में एक घटक होना चाहिए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक परिपाटी चुनें।** या तो `children` को एक फ़ंक्शन के रूप में या `render` नामक एक prop उपयोग करें, और एक codebase में उस पर टिके रहें। JSX में `children` बेहतर पढ़ता है; एक नामित prop कई render slots की अनुमति देता है, जैसे `renderItem` और `renderEmpty`।
- **render फ़ंक्शन को कड़ाई से type करें।** `children: (state: HoldState) => ReactNode` callers को पूर्ण autocomplete देता है और उन्हें ग़लती से सादे elements पास करने से रोकता है।
- **state object को छोटा रखें।** मान और actions उजागर करें, आंतरिक state के लिए setters नहीं। अनुबंध जितना छोटा, आप कार्यान्वयन बदलने के लिए उतने स्वतंत्र।
- **`PureComponent` और `React.memo` का ध्यान रखें।** inline परिभाषित एक render prop हर render पर एक नया फ़ंक्शन है, इसलिए एक memoized render-prop घटक फिर भी फिर से render होता है। अगर यह मायने रखता है तो फ़ंक्शन को एक बार परिभाषित करें।
- **घड़ी उपयोग करें, tick गिनतियाँ नहीं।** किसी भी timer घटक को `Date.now()` से फिर से गणना करनी चाहिए, क्योंकि intervals भटकते हैं और पृष्ठभूमि tabs में रुकते हैं।
- **render फ़ंक्शन के ज़रिए परखें।** घटक को एक फ़ंक्शन के साथ render करें जो इसे प्राप्त state पकड़ता है, फिर fake timers के तहत समय आगे बढ़ने पर उस state पर assert करें।

## ज्ञात उपयोग

- रिएक्ट का Context API, जैसा React 16.3 में प्रस्तुत किया गया, `<Context.Consumer>` उजागर करता था, जो अपने child के रूप में एक फ़ंक्शन लेता है।
- रिएक्ट Router संस्करण 4 और 5 `<Route>` पर `render` और `children` function props का समर्थन करते थे।
- फ़ॉर्मिक का `<Formik>` घटक children के रूप में एक फ़ंक्शन स्वीकार करता है जो form state और handlers प्राप्त करता है।
- डाउनशिफ़्ट, एक सुलभ autocomplete library, hooks जोड़ने से पहले एक render prop के इर्द-गिर्द बनी थी।
- रिएक्ट Motion और react-virtualized ने callers को animated या virtualized items बनाने देने के लिए render props उपयोग किए।

## संबंधित पैटर्न

- [हायर-ऑर्डर कंपोनेंट](../हायर-ऑर्डर-कंपोनेंट/): दूसरी hooks-पूर्व पुनः उपयोग तकनीक; यह बाहर से props inject करती है जहाँ render props caller को उन्हें अंदर खींचने देते हैं।
- [कंपाउंड कंपोनेंट](../कंपाउंड-कंपोनेंट/): एक फ़ंक्शन को state पास करने के बजाय कई सहयोगी children के बीच अंतर्निहित state साझा करते हैं।
- [कंटेनर-प्रेज़ेंटेशनल कंपोनेंट](../कंटेनर-प्रेज़ेंटेशनल-कंपोनेंट/): एक render-prop घटक एक container है जिसका presentational हिस्सा प्रति call site चुना जाता है।
- [हायर-ऑर्डर फ़ंक्शन](../हायर-ऑर्डर-फ़ंक्शन/): एक render-prop घटक एक घटक है जो एक फ़ंक्शन लेता है।
- [इनवर्ज़न ऑफ़ कंट्रोल](../इनवर्ज़न-ऑफ़-कंट्रोल/): साझा घटक caller का कोड बुलाता है, उल्टा नहीं।
- [टेम्पलेट मेथड](../टेम्पलेट-मेथड/) और [स्ट्रैटेजी](../स्ट्रैटेजी/): “एक चरण किसी और पर टालें” के class-आधारित पूर्वज।
- [क्लोज़र](../क्लोज़र/): render फ़ंक्शन caller के props पर close करता है, यही inline उपयोग को इतना सुविधाजनक बनाता है।

## संदर्भ और आगे पढ़ने के लिए

- React दस्तावेज़ीकरण (legacy), “Render Props”। <https://legacy.reactjs.org/docs/render-props.html>
- Michael Jackson, “Use a Render Prop!”, React Training blog, 2017।
- React दस्तावेज़ीकरण, “Reusing Logic with Custom Hooks”। <https://react.dev/learn/reusing-logic-with-custom-hooks>
- React दस्तावेज़ीकरण (legacy), “Introducing Hooks”। <https://legacy.reactjs.org/docs/hooks-intro.html>
- Kent C. Dodds, “Inversion of Control”, kentcdodds.com। <https://kentcdodds.com/blog/inversion-of-control>
- Lydia Hallie और Addy Osmani, “Render Props Pattern”, *Learning Patterns* में, patterns.dev।
- Formik दस्तावेज़ीकरण, “<Formik />”। <https://formik.org/docs/api/formik>
- GitHub पर Downshift repository। <https://github.com/downshift-js/downshift>
- Wikipedia, “Inversion of control”। <https://en.wikipedia.org/wiki/Inversion_of_control>
