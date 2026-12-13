---
title: कंटेनर-प्रेज़ेंटेशनल कंपोनेंट
slug: कंटेनर-प्रेज़ेंटेशनल-कंपोनेंट
category: user-interface
kind: pattern
summary: UI घटकों को presentational घटकों में बाँटें जो केवल वह render करते हैं जो उन्हें props के ज़रिए मिलता है, और container घटकों में जो डेटा fetch करते हैं, state रखते हैं, और इसे नीचे पास करते हैं।
aliases:
  - कंटेनर-प्रेज़ेंटेशनल घटक
  - स्मार्ट और डम्ब घटक
  - स्टेटफ़ुल और स्टेटलेस घटक
  - Container-Presentational Components
  - Smart and Dumb Components
  - Stateful and Stateless Components
tags:
  - react
  - components
  - separation-of-concerns
  - front-end
related:
  - हायर-ऑर्डर-कंपोनेंट
  - रेंडर-प्रॉप्स
  - प्रोवाइडर
  - फ़्लक्स
  - पैसिव-व्यू
  - प्रेज़ेंटेशन-मॉडल
  - सरोकारों-का-पृथक्करण
  - एटॉमिक-डिज़ाइन
---
# कंटेनर-प्रेज़ेंटेशनल कंपोनेंट

## सारांश

container-presentational विभाजन UI घटकों को दो भूमिकाओं में बाँटता है। presentational घटक तय करते हैं कि चीज़ें कैसी दिखती हैं: वे props के ज़रिए डेटा और callbacks प्राप्त करते हैं और markup render करते हैं, इस ज्ञान के बिना कि डेटा कहाँ से आया। container घटक तय करते हैं कि चीज़ें कैसे काम करती हैं: वे डेटा fetch करते हैं, stores को subscribe करते हैं, state रखते हैं, और परिणाम presentational घटकों को पास करते हैं। Dan Abramov ने 2015 में React के लिए इस विभाजन को लोकप्रिय बनाया, और बाद में उल्लेख किया कि hooks अधिकांश कोड में कठोर विभाजन को अनावश्यक बनाते हैं, हालाँकि अंतर्निहित विचार अभी भी लाभ देता है।

## अन्य नाम

स्मार्ट और डम्ब घटक (Smart and Dumb Components), स्टेटफ़ुल और स्टेटलेस घटक, मोटे और पतले घटक, और स्क्रीन और घटक। अंतर्निहित विचार घटक सीमा पर लागू [separation of concerns](https://en.wikipedia.org/wiki/Separation_of_concerns) है।

## उद्देश्य

rendering तर्क को डेटा पहुँच और दुष्प्रभावों से मुक्त रखें, ताकि एक UI के दृश्य हिस्सों को अलगाव में फिर से उपयोग, preview, और परखा जा सके, और डेटा तर्क markup को छुए बिना बदल सके।

## समस्या

एक ग्राहक खाता क्षेत्र में एक order history पृष्ठ पर विचार करें। पहला संस्करण एक घटक है। यह router से उपयोगकर्ता का ID पढ़ता है, एक effect में `fetch("/api/orders?customer=...")` बुलाता है, state में `loading`, `error`, `orders`, और `statusFilter` रखता है, API बुलाकर और फिर से fetch करके एक “Cancel order” बटन संभालता है, और status badges, स्वरूपित मुद्रा, और एक ख़ाली state के साथ एक filter करने योग्य table render करता है।

वह घटक काम करता है, और फिर उसी sprint में तीन अनुरोध आते हैं। support टीम अपने आंतरिक admin उपकरण में वही order table चाहती है, लेकिन एक अलग API से भरा जो किसी भी ग्राहक के orders लौटाता है। डिज़ाइन टीम घटक gallery में table की हर state (loading, ख़ाली, त्रुटि, दस orders, एक रद्द order) चाहती है ताकि वे इसकी समीक्षा कर सकें। और QA `fetch` और router को mock किए बिना ख़ाली state और मुद्रा स्वरूपण के लिए tests चाहता है।

इनमें से कुछ भी आसान नहीं, क्योंकि markup और डेटा पहुँच आपस में जुड़े हैं। gallery में table दिखाने के लिए आपको एक network का नक़ली रूप बनाना पड़ता है। admin उपकरण में इसे फिर से उपयोग करने के लिए आपको इसे fork करना होगा या एक `source` prop जोड़ना होगा जो घटक के अंदर दो APIs के बीच बदलता है। table कैसा दिखता है इसका हर test साथ खींचता है कि डेटा कैसे आता है।

## संदर्भ और प्रभावी कारक

- **एक ही दृश्य तत्व अलग डेटा स्रोतों के साथ दिखता है।** ग्राहक और admin views, live और mock डेटा, वास्तविक और preview।
- **designers और developers हर दृश्य state देखना चाहते हैं।** Storybook जैसी घटक galleries उन घटकों के साथ सबसे अच्छा काम करती हैं जो सब कुछ props के रूप में लेते हैं।
- **डेटा तर्क अपने schedule पर बदलता है।** REST से GraphQL में जाना, या caching जोड़ना, markup संपादित करने की माँग नहीं करना चाहिए।
- **rendering के tests सस्ते होने चाहिए।** props के साथ एक घटक render करना तेज़ और नियतात्मक है; fetch करने वाले को render करना दोनों में से कुछ नहीं।
- **बाँटने की एक लागत है।** जहाँ एक काफ़ी होता वहाँ दो घटक और एक props interface, साथ ही जहाँ अलग करने को कुछ नहीं वहाँ बाँटने का प्रलोभन।
- **hooks रेखा धुँधली करते हैं।** एक custom hook एक दूसरा घटक बनाए बिना डेटा तर्क को एक घटक से बाहर खींच सकता है।

## समाधान

हर घटक को दो कामों में से एक दें।

- **Presentational घटक।** इससे संबंधित कि चीज़ें कैसी दिखती हैं। डेटा और callbacks विशेष रूप से props के ज़रिए प्राप्त करता है। अधिकतम केवल-UI state रखता है (क्या एक dropdown खुला है, किस पंक्ति पर hover है)। stores, API clients, routers, या application डेटा वहन करने वाला context import नहीं करता। आमतौर पर एक सादे function घटक के रूप में लिखा जाता है। अक्सर दूसरे presentational घटक रखता है और कई जगहों पर फिर से उपयोग होता है।
- **Container घटक।** इससे संबंधित कि चीज़ें कैसे काम करती हैं। डेटा fetch करता है, stores को subscribe करता है, route parameters पढ़ता है, application state रखता है, और दुष्प्रभाव करने वाले callbacks परिभाषित करता है। अपना कम या कोई markup render नहीं करता, आमतौर पर भरे props के साथ बस एक presentational घटक।

उनके बीच अनुबंध presentational घटक का props interface है। वह interface एक छोटा, typed API है जो ठीक बताता है कि view को क्या चाहिए। कुछ भी जो इसे संतुष्ट करता है, चाहे एक container, एक test, या एक gallery story, view चला सकता है।

यह एक पुराने विचार का React-युग रूप है। Martin Fowler का [पैसिव व्यू](../पैसिव-व्यू/) भी view से तर्क हटाता है और इसे बाहर से चलाए जाने के लिए छोड़ता है। अंतर यह है कि container स्वयं उसी tree में एक घटक है, एक अलग presenter object नहीं, और presentational घटक setter कॉलों से कुरेदे जाने के बजाय डेटा प्राप्त करता है।

## संरचना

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

container बाहरी दुनिया के साथ बातचीत का स्वामी है: route parameters अंदर, API कॉलें बाहर। यह परिणामों को props में बदलता है और presentational `OrderTable` render करता है, जो छोटे presentational टुकड़ों की रचना करता है। एक gallery story, एक test, या एक अलग container (admin उपकरण का) वही props देकर वही table render कर सकता है।

## उदाहरण

पहले presentational पक्ष। यह जानता है कि orders कैसे दिखते हैं और इसके बारे में कुछ नहीं कि वे कहाँ से आते हैं।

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

अब ग्राहक खाता पृष्ठ के लिए container। यह route पढ़ता है, API से बात करता है, और state का स्वामी है। यह table के अलावा कुछ render नहीं करता।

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

लाभ दूसरे दो उपभोक्ताओं में दिखता है। एक gallery story या एक test स्थिर props के साथ और बिना network के table render करता है:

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

और admin उपकरण एक अलग API के विरुद्ध अपना छोटा container लिखता है, `onCancel` छोड़ता है क्योंकि support agents एक दूसरे workflow से रद्द करते हैं, और `OrderTable` को अपरिवर्तित फिर से उपयोग करता है।

hooks के साथ, आप अक्सर container घटक छोड़ सकते हैं और इसके तर्क को `useCustomerOrders(customerId)` जैसे एक custom hook में ले जा सकते हैं जो `{ state, cancel, cancelingId }` लौटाता है। पृष्ठ घटक फिर hook बुलाता है और `OrderTable` render करता है। अलगाव बचता है; केवल अतिरिक्त घटक ग़ायब होता है।

## कब उपयोग करें

- एक दृश्य घटक को एक से अधिक स्रोतों से डेटा render करना चाहिए, जैसे एक ही table के ग्राहक और admin views।
- आप एक घटक gallery या design system अनुरक्षित करते हैं और हर दृश्य state को props से दोहराने योग्य चाहते हैं।
- rendering tests network mocks, routers, या stores के बिना चलने चाहिए।
- अलग लोग रूप और डेटा तर्क के स्वामी हैं, और आप हस्तांतरण के रूप में एक typed props interface चाहते हैं।
- डेटा परत के बदलने की संभावना है (नया API, नया cache, नई store library) जबकि दृश्य वहीं रहते हैं।

## कब उपयोग न करें

- हर घटक के लिए एक व्यापक नियम के रूप में। एक अकेले डेटा स्रोत वाला एक बार का settings panel दो में बाँटे जाने से कम पाता है।
- जब एक custom hook डेटा तर्क वहन कर सके। एक hook अतिरिक्त घटक के बिना वही अलगाव देता है।
- गहरे नेस्टेड उपभोक्ताओं के लिए जिन सभी को वही डेटा चाहिए। कई presentational परतों से props पिरोना prop drilling बनाता है; शीर्ष पर एक [प्रोवाइडर](../प्रोवाइडर/) अक्सर बेहतर फिट है।
- जब “container” में केवल एक अकेला prop pass-through होगा। यह एक ख़ाली परत है, एक अलगाव नहीं।
- server-component frameworks में जहाँ server घटक पहले से fetch करता है और client घटक पहले से render करता है। framework ने आपके लिए रेखा खींच दी है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| presentational घटक डेटा स्रोतों के पार पुन: प्रयोज्य हैं | हर विभाजन के लिए अधिक files और एक props interface |
| हर दृश्य state galleries और tests में props से दोहराने योग्य है | कभी न बदलने वाले घटकों के समय-पूर्व विभाजन को प्रोत्साहित करता है |
| डेटा तर्क markup को छुए बिना बदल सकता है | containers पतले pass-throughs बन सकते हैं जो परोक्षता जोड़ते हैं |
| props interfaces ठीक दस्तावेज़ित करते हैं कि एक view को क्या चाहिए | presentational घटकों के गहरे trees prop drilling की ओर ले जाते हैं |
| दृश्य और डेटा चिंताओं के बीच स्पष्ट स्वामित्व | hooks कम संरचना के साथ वही लाभ देते हैं, जो विभाजन को पुराना महसूस कराता है |

केंद्रीय तनाव अलगाव और औपचारिकता के बीच है। एक साफ़ props interface वाला presentational घटक एक UI codebase में आपके बनाए सबसे पुन: प्रयोज्य चीज़ों में से एक है। लेकिन हर विभाजन एक file और एक interface जोड़ता है, और अधिकांश घटकों का केवल एक डेटा स्रोत होता है। Abramov ने स्वयं 2019 में लिखा कि वे अब default रूप से घटकों को इस तरह बाँटने का सुझाव नहीं देते, क्योंकि hooks आपको अतिरिक्त घटक के बिना तर्क निकालने देते हैं। उपयोगी नियम पैटर्न के नीचे वाला है: जहाँ पुनः उपयोग या testing को लाभ होगा वहाँ rendering कोड को डेटा पहुँच से मुक्त रखें, और जो भी तंत्र (container, hook, या [हायर-ऑर्डर कंपोनेंट](../हायर-ऑर्डर-कंपोनेंट/)) सबसे हल्का हो उसे उपयोग करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **रेखा props interface पर खींचें।** अगर एक घटक एक API client, एक store, या एक router hook import करता है, तो यह presentational नहीं, चाहे इसका नाम कुछ भी कहे।
- **presentational घटकों में केवल-UI state ठीक है।** एक hover state या एक खुला menu एक घटक को “smart” नहीं बनाता। application डेटा बनाता है।
- **loading और त्रुटियों को डेटा के रूप में मॉडल करें।** `LoadState` जैसा एक discriminated union presentational घटक को हर state render करने देता है, और stories को हर एक कवर करने देता है।
- **वैकल्पिक क्षमताओं को वैकल्पिक props बनाएँ।** `onCancel` छोड़ना cancel बटन छिपाता है; यह एक अलग `canCancel` flag से साफ़ है।
- **जब पैटर्न यांत्रिक हो तो containers उत्पन्न करें।** React Redux का `connect` एक [हायर-ऑर्डर कंपोनेंट](../हायर-ऑर्डर-कंपोनेंट/) है जो दो mapping फ़ंक्शनों से एक container बनाता है।
- **folders को भूमिका द्वारा नाम न दें।** files को `containers/` और `components/` directories में समूहित करना एक सुविधा को tree में बिखेरता है। हर container को उस view के बगल में रखें जिसे यह चलाता है।

## ज्ञात उपयोग

- डैन अब्रामोव के 2015 के लेख ने React के लिए पैटर्न का नामकरण किया, और इसने शुरुआती Redux मार्गदर्शन को आकार दिया।
- रिएक्ट Redux का `connect` फ़ंक्शन container घटक उत्पन्न करता है जो store state और dispatch को एक presentational घटक के props पर map करते हैं।
- स्टोरीबुक जैसी घटक galleries पूरी तरह props से render होने वाले घटकों पर निर्भर हैं।
- नेक्स्ट.जेएस App Router और दूसरे React Server Components frameworks काम को एक समान रेखा के साथ बाँटते हैं, server घटक डेटा fetch करते हैं और client घटक अंतःक्रिया संभालते हैं।

## संबंधित पैटर्न

- [हायर-ऑर्डर कंपोनेंट](../हायर-ऑर्डर-कंपोनेंट/): एक फ़ंक्शन जो containers उत्पन्न करता है, जैसा React Redux का `connect` करता है।
- [रेंडर प्रॉप्स](../रेंडर-प्रॉप्स/): एक container के डेटा को मनमाने markup को देने का एक और तरीक़ा, caller view चुनता है।
- [प्रोवाइडर](../प्रोवाइडर/): tree में गहरे साझा डेटा देता है, उन props को घटाते हुए जिन्हें containers को नीचे पिरोना पड़ता है।
- [फ़्लक्स](../फ़्लक्स/): वह store architecture जिसे शुरुआती containers subscribe करते थे।
- [पैसिव व्यू](../पैसिव-व्यू/): बाहर से चलाए जाने वाले एक तर्क-मुक्त view का desktop-युग पैटर्न।
- [प्रेज़ेंटेशन मॉडल](../प्रेज़ेंटेशन-मॉडल/): view state और व्यवहार को एक अलग model object में खींचता है; containers घटक tree के अंदर समान भूमिका निभाते हैं।
- [सरोकारों का पृथक्करण](../सरोकारों-का-पृथक्करण/): वह सिद्धांत जिसे यह पैटर्न लागू करता है।
- [एटॉमिक डिज़ाइन](../एटॉमिक-डिज़ाइन/): स्वयं presentational घटकों को व्यवस्थित करने के लिए एक शब्दावली।

## संदर्भ और आगे पढ़ने के लिए

- Dan Abramov, “Presentational and Container Components”, Medium, 2015, एक 2019 अद्यतन नोट के साथ। <https://medium.com/@dan_abramov/smart-and-dumb-components-7ca2f9a7c7d0>
- Lydia Hallie और Addy Osmani, “Container/Presentational Pattern”, *Learning Patterns* में, patterns.dev।
- React दस्तावेज़ीकरण, “Reusing Logic with Custom Hooks”। <https://react.dev/learn/reusing-logic-with-custom-hooks>
- React Redux दस्तावेज़ीकरण, “connect()”। <https://react-redux.js.org/api/connect>
- React Redux दस्तावेज़ीकरण, “Hooks”। <https://react-redux.js.org/api/hooks>
- Martin Fowler, “GUI Architectures”, martinfowler.com, 2006। <https://martinfowler.com/eaaDev/uiArchs.html>
- Wikipedia, “Separation of concerns”। <https://en.wikipedia.org/wiki/Separation_of_concerns>
