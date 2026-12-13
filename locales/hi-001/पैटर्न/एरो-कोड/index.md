---
title: एरो कोड
slug: एरो-कोड
category: code-smells
kind: code-smell
summary: गहराई से nested conditionals और loops जो वास्तविक काम को बहुत दाईं ओर धकेलते हैं, एक तीर के सिरे का आकार बनाते हुए जिसे पढ़ना, परीक्षण करना, और बदलना कठिन है।
aliases:
  - तीर कोड
  - एरो कोड
  - गहरी नेस्टिंग
  - विनाश का पिरामिड
  - Arrow Code
  - Arrow Anti-Pattern
  - Deep Nesting
  - Pyramid of Doom
tags:
  - readability
  - control-flow
  - refactoring
  - code-quality
related:
  - नेस्टेड-कंडीशनल-को-गार्ड-क्लॉज़-से-बदलें
  - कंडीशनल-जटिलता
  - लंबा-फ़ंक्शन
  - कॉलबैक-हेल
  - फ़ंक्शन-निकालें
  - कंडीशनल-को-विघटित-करें
  - स्पैगेटी-कोड
  - फ़ेल-फ़ास्ट
---
# एरो कोड

## सारांश

Arrow code एक function है जिसके `if` कथन और loops इतने गहराई से nested हैं कि indentation दाईं ओर इंगित करने वाला एक तीर का सिरा बनाता है, महत्वपूर्ण काम नोक पर दबा हुआ। Jeff Atwood ने अपनी 2006 Coding Horror post “Flattening Arrow Code” में इसे नाम दिया और वर्णित किया। एक अकेली पंक्ति को समझने के लिए पाठक को हर घेरने वाली शर्त को दिमाग़ में रखना पड़ता है, और विफलताओं को संभालने वाली `else` branches उन शर्तों से दूर समाप्त होती हैं जिनसे वे संबंधित हैं। सामान्य इलाज विफलता के लिए जल्दी जाँचना और return करना है, ताकि मुख्य path बाएँ हाशिये पर नीचे चले।

## लक्षण

- indentation जो चार, पाँच, या अधिक स्तर चढ़ता है, फिर closing braces की एक सीढ़ी से वापस नीचे आता है।
- “happy path”, वह चीज़ जिसे करने के लिए function मौजूद है, [nesting](https://en.wikipedia.org/wiki/Nesting_(computing)) के सबसे गहरे स्तर पर बैठता है।
- function के तल पर `else` blocks जो शीर्ष पर जाँची गई शर्तों के लिए errors संभालते हैं, इसलिए आप उन्हें मिलाने के लिए scroll करते हैं।
- closing braces पर `} // end if customer active` जैसी टिप्पणियाँ।
- पंक्तियाँ जो wrap होती हैं या क्षैतिज रूप से scroll होती हैं क्योंकि indentation ने screen खा ली।
- static विश्लेषण इसे चिह्नित करता है: ESLint का `max-depth` नियम, उच्च [cyclomatic complexity](https://en.wikipedia.org/wiki/Cyclomatic_complexity), और विशेष रूप से उच्च cognitive complexity, SonarSource से एक metric जो nesting के हर स्तर के लिए एक दंड जोड़ता है।
- asynchronous कोड में, callbacks के अंदर callbacks से बना वही आकार, जिसे अक्सर “pyramid of doom” कहा जाता है।

## यह नुकसानदेह क्यों है

**पाठकों को अपने दिमाग़ में एक stack रखना पड़ता है।** नोक पर पंक्ति को समझने के लिए, आपको इसके ऊपर हर शर्त जानने की ज़रूरत है: ग्राहक मौजूद है, और सक्रिय है, और order ship नहीं हुआ, और window बीती नहीं है, और राशि धनात्मक है। मानव कार्यशील memory छोटी है। हर अतिरिक्त स्तर एक और item है जिसे पाठक गिरा सकता है।

**error handling अपने कारण से दूर बहता है।** arrow code में, जाँच `if (order)` पंक्ति 3 पर है और इसका `else { throw new Error("Order not found") }` पंक्ति 40 पर है। उन्हें मिलाना त्रुटि-प्रवण है, और एक को दूसरे के बिना संपादित करना आसान है। bugs बेमेल `else` में छिपते हैं।

**हर नया नियम इसे बदतर बनाता है।** सबसे कम प्रतिरोध का रास्ता मौजूदा नोक को एक और `if` में लपेटना है। तीर हर बार एक स्तर बढ़ता है, और function कभी refactor नहीं होता क्योंकि हर बदलाव छोटा दिखता है।

**परीक्षण लिखना कठिन और भरोसा करना कठिन है।** happy path तक पहुँचने के लिए हर घेरने वाली शर्त को संतुष्ट करना पड़ता है, और हर शुरुआती विफलता को अपना setup चाहिए। coverage reports दिखाती हैं कि कौन सी पंक्तियाँ चलीं, लेकिन शायद ही कभी स्पष्ट करती हैं कि एक branch शर्तों के किस संयोजन के साथ पहुँची।

**यह निर्णय की संरचना छिपाता है।** कई arrow functions वास्तव में स्वतंत्र preconditions की एक सूची हैं जिसके बाद एक कार्य है। nesting उन्हें परस्पर निर्भर विकल्पों के एक tree जैसा दिखाता है, जो कोड वास्तव में जो करता है उससे अधिक जटिल चीज़ है।

## कारण

- **एकल निकास बिंदु सिद्धांत।** [structured programming](https://en.wikipedia.org/wiki/Structured_programming) शैली का एक पुराना नियम कहता है कि हर function का तल पर एक `return` होना चाहिए। exceptions और garbage collection वाली भाषाओं में, वह नियम ज़्यादातर nesting के लिए मजबूर करता है। Atwood की post और Fowler की guard clause refactoring दोनों इसके बजाय शुरुआती returns के पक्ष में तर्क देते हैं।
- **क्रमिक वृद्धि।** हर आवश्यकता मौजूदा core के चारों ओर एक और wrapper जोड़ती है।
- **पहले happy path लिखना**, फिर किनारे के मामले खोजे जाने पर इसे जाँचों में लपेटना।
- **एक function में मिश्रित चिंताएँ।** validation, authorization, lookup, और वास्तविक काम सभी एक body में रहते हैं, इसलिए उनकी शर्तें ढेर होती हैं।
- **callback-शैली asynchronous कोड**, जहाँ हर कदम की निरंतरता पिछले के अंदर nested है। TypeScript में, `async`/`await` इस कारण का अधिकांश हटाता है।

## उदाहरण

एक support tool refunds जारी करता है। function कई sprints में बढ़ा, हर एक एक जाँच जोड़ता।

```typescript
interface Order {
  id: string;
  customerId: string;
  status: "pending" | "paid" | "shipped" | "delivered" | "refunded";
  totalCents: number;
  deliveredAt: Date | null;
}
interface Agent { id: string; canRefund: boolean; refundLimitCents: number }
type RefundResult = { ok: true; refundId: string } | { ok: false; reason: string };

declare const orders: { find(id: string): Promise<Order | null> };
declare const gateway: { refund(orderId: string, amountCents: number): Promise<string> };

const REFUND_WINDOW_DAYS = 30;
const MS_PER_DAY = 86_400_000;

export async function refundOrder(orderId: string, amountCents: number, agent: Agent, now: Date): Promise<RefundResult> {
  const order = await orders.find(orderId);
  if (order) {
    if (agent.canRefund) {
      if (order.status === "paid" || order.status === "delivered") {
        if (amountCents > 0 && amountCents <= order.totalCents) {
          if (amountCents <= agent.refundLimitCents) {
            if (
              order.deliveredAt === null ||
              now.getTime() - order.deliveredAt.getTime() <= REFUND_WINDOW_DAYS * MS_PER_DAY
            ) {
              const refundId = await gateway.refund(order.id, amountCents);
              return { ok: true, refundId };
            } else {
              return { ok: false, reason: "Refund window has closed" };
            }
          } else {
            return { ok: false, reason: "Amount exceeds your refund limit" };
          }
        } else {
          return { ok: false, reason: "Invalid refund amount" };
        }
      } else {
        return { ok: false, reason: `Cannot refund an order that is ${order.status}` };
      }
    } else {
      return { ok: false, reason: "You are not allowed to issue refunds" };
    }
  } else {
    return { ok: false, reason: "Order not found" };
  }
}
```

वह एक पंक्ति जो मायने रखती है, payment gateway को call, छह स्तर गहरी है। यह जाँचने के लिए कि “Amount exceeds your refund limit” वास्तव में सीमा जाँच से संबंधित है, आपको braces गिनने होंगे। और जब product पूछता है “खुले dispute वाले orders को refund नहीं किया जा सकता”, स्पष्ट संपादन एक सातवाँ स्तर है।

शर्तों को देखें और आप देखेंगे कि वे एक दूसरे की branches पर निर्भर नहीं हैं। हर एक एक precondition है जो या तो सही है या function को समाप्त करती है। इसलिए हर एक को एक [guard](https://en.wikipedia.org/wiki/Guard_(computer_science)) में उलटें जो तुरंत return करता है, और संयुक्त तिथि परीक्षण को एक नामित function में खींचें:

```typescript
function withinRefundWindow(order: Order, now: Date): boolean {
  if (order.deliveredAt === null) return true;
  return now.getTime() - order.deliveredAt.getTime() <= REFUND_WINDOW_DAYS * MS_PER_DAY;
}

const fail = (reason: string): RefundResult => ({ ok: false, reason });

export async function refundOrder(orderId: string, amountCents: number, agent: Agent, now: Date): Promise<RefundResult> {
  const order = await orders.find(orderId);
  if (!order) return fail("Order not found");
  if (!agent.canRefund) return fail("You are not allowed to issue refunds");
  if (order.status !== "paid" && order.status !== "delivered") {
    return fail(`Cannot refund an order that is ${order.status}`);
  }
  if (amountCents <= 0 || amountCents > order.totalCents) return fail("Invalid refund amount");
  if (amountCents > agent.refundLimitCents) return fail("Amount exceeds your refund limit");
  if (!withinRefundWindow(order, now)) return fail("Refund window has closed");

  const refundId = await gateway.refund(order.id, amountCents);
  return { ok: true, refundId };
}

// Usage
const result = await refundOrder("ord_981", 1500, { id: "agt_7", canRefund: true, refundLimitCents: 5000 }, new Date());
if (!result.ok) console.warn(result.reason);
```

हर नियम अब एक पंक्ति है, इसके बगल में इसके विफलता संदेश के साथ। happy path बाएँ हाशिये पर, तल पर है, जहाँ पाठक इसे खोजते हैं। dispute नियम जोड़ना स्पष्ट स्थान पर एक और guard है। व्यवहार अपरिवर्तित है; इसे साबित करने का एक त्वरित तरीका पुराने संस्करण के विरुद्ध प्रति विफलता कारण एक परीक्षण लिखना है, फिर उन्हें नए के विरुद्ध चलाना।

loops वही आकार उत्पन्न करते हैं। orders पर एक `for` जिसमें स्थिति के लिए एक `if` है जिसमें पंक्तियों पर एक `for` है जिसमें stock के लिए एक `if` है किसी भी काम के होने से पहले चार स्तर है। एक loop के अंदर, `continue` वह भूमिका निभाता है जो `return` एक function में निभाता है: body के शीर्ष पर उन items को छोड़ें जो योग्य नहीं हैं, और processing एक स्तर पर रहती है। अक्सर loop से पहले एक `filter` वही बात और भी स्पष्ट रूप से कहता है।

पठनीयता दावों पर एक नोट: guard clauses केवल रुचि का विषय नहीं हैं। cognitive complexity, ऊपर उल्लेखित metric, मूल function को सपाट वाले से कहीं अधिक score करता है, भले ही दोनों में निर्णय बिंदुओं की समान संख्या है और इसलिए समान cyclomatic complexity। nesting ठीक वही है जो अंतर बनाता है।

जब guards की सूची स्वयं लंबी होती है, अगला कदम validation को कार्य से अलग करना है: पहली विफलता लौटाने वाला एक `validateRefund` उत्पन्न करने के लिए guards पर [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/), `refundOrder` को दो पंक्तियों के साथ छोड़ते हुए। अगर नियम ग्राहक tier या region द्वारा भिन्न होने लगते हैं, तो यह nesting के बजाय [कंडीशनल जटिलता](../कंडीशनल-जटिलता/) का संकेत है, और refactorings का एक अलग set लागू होता है।

## मददगार रीफ़ैक्टरिंग

- [नेस्टेड कंडीशनल को गार्ड क्लॉज़ से बदलें](../नेस्टेड-कंडीशनल-को-गार्ड-क्लॉज़-से-बदलें/): प्राथमिक इलाज। हर precondition को उलटें और जल्दी return या throw करें।
- [कंडीशनल को विघटित करें](../कंडीशनल-को-विघटित-करें/): संयुक्त शर्तों को एक नाम दें, जैसे `withinRefundWindow`।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): एक गहरे loop या एक गहरी branch की body को अपने function में ले जाएँ, जो nesting स्तर को reset करता है।
- [कंडीशनल एक्सप्रेशन समेकित करें](../कंडीशनल-एक्सप्रेशन-समेकित-करें/): जब कई nested जाँचें एक ही परिणाम की ओर ले जाती हैं, तो उन्हें एक शर्त में मिलाएँ।
- [लूप विभाजित करें](../लूप-विभाजित-करें/) और [लूप को पाइपलाइन से बदलें](../लूप-को-पाइपलाइन-से-बदलें/): जब nesting filters वाले loops से आती है, `filter` और `map` इसे सपाट करते हैं।
- callback pyramids के लिए, `async`/`await` या promise श्रृंखलाओं में बदलें; [कॉलबैक हेल](../कॉलबैक-हेल/) देखें।

## कब उपयोग करें

कुछ nesting ईमानदार और ठीक है:

- **दो या तीन स्तर** जहाँ हर स्तर एल्गोरिदम का एक वास्तविक भाग है, जैसे एक ग्रिड की पंक्तियों और कॉलमों पर पुनरावृत्ति।
- **ब्रांच जो वास्तव में पदानुक्रमित हैं**, जहाँ आंतरिक निर्णय केवल बाहरी के अंदर अर्थपूर्ण है और हर ब्रांच के दोनों पक्ष वास्तविक काम करते हैं। गार्ड क्लॉज़ पूर्व-शर्तों पर फ़िट होते हैं, संतुलित विकल्पों पर नहीं।
- **संसाधन स्कोप जिन्हें नेस्ट होना चाहिए**, जैसे एक लॉक के अंदर एक ट्रांज़ैक्शन, विशेष रूप से `using` या `try`-with-resources के बिना भाषाओं में। टाइपस्क्रिप्ट की `using` घोषणाएँ (टाइपस्क्रिप्ट 5.2 से उपलब्ध) इनमें से कुछ को सपाट कर सकती हैं।
- **प्रदर्शन-महत्वपूर्ण आंतरिक लूप** जहाँ फ़ंक्शन निकालना मापने योग्य रूप से नुकसान पहुँचाता है और एक प्रोफ़ाइलर ऐसा कहता है।

## कब उपयोग न करें

कोड को सपाट करें जब:

- nesting चार या अधिक स्तरों तक पहुँचती है, या आपके linter की `max-depth` सीमा तक।
- nested शर्तें स्वतंत्र preconditions हैं, हर एक अपने विफलता परिणाम के साथ।
- `else` branches अपने `if` से दूर हैं, या closing braces टिप्पणियाँ ले जाते हैं।
- आप एक और शर्त जोड़ने वाले हैं। पहले सपाट करें, फिर guard जोड़ें।
- function सुरक्षा संवेदनशील है, जैसे authorization जाँचें, जहाँ एक ग़लत स्थान वाला `else` पहुँच दे सकता है।

## संबंधित पैटर्न

- [नेस्टेड कंडीशनल को गार्ड क्लॉज़ से बदलें](../नेस्टेड-कंडीशनल-को-गार्ड-क्लॉज़-से-बदलें/): वह refactoring जो इस smell को ठीक करती है।
- [कंडीशनल जटिलता](../कंडीशनल-जटिलता/): एक निकट पड़ोसी। arrow code आकार (गहराई) के बारे में है; conditional complexity branching तर्क की मात्रा और परिवर्तनशीलता के बारे में है, जो सपाट हो सकती है और फिर भी पालन करना कठिन।
- [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/): arrow code आमतौर पर लंबा भी होता है, और functions निकालना दोनों में मदद करता है।
- [कॉलबैक हेल](../कॉलबैक-हेल/): उसी आकार का asynchronous संस्करण, nested शर्तों के बजाय nested निरंतरताओं के कारण।
- [स्पैगेटी कोड](../स्पैगेटी-कोड/): एक program में असंरचित नियंत्रण प्रवाह। arrow code एक function के भीतर अति संरचित नियंत्रण प्रवाह है।
- [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/): guard clauses के पीछे का सिद्धांत: अमान्य स्थितियों का जल्दी पता लगाएँ और रुकें।

## संदर्भ और आगे पढ़ने के लिए

- Jeff Atwood, “Flattening Arrow Code”, Coding Horror, 2006। <https://blog.codinghorror.com/flattening-arrow-code/>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Replace Nested Conditional with Guard Clauses और Decompose Conditional का वर्णन करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, refactorings का online catalog। <https://refactoring.com/catalog/>
- Steve McConnell, *Code Complete*, दूसरा संस्करण, Microsoft Press, 2004। गहरी nesting की लागतों और इसे कम करने की तकनीकों पर चर्चा करता है।
- G. Ann Campbell, “Cognitive Complexity: A new way of measuring understandability”, SonarSource white paper। <https://www.sonarsource.com/docs/CognitiveComplexity.pdf>
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007। guard clauses पर चर्चा करता है।
- ESLint दस्तावेज़ीकरण, “max-depth” नियम। <https://eslint.org/docs/latest/rules/max-depth>
- Wikipedia, “Pyramid of doom (programming)”। <https://en.wikipedia.org/wiki/Pyramid_of_doom_(programming)>
- Wikipedia, “Guard (computer science)”। <https://en.wikipedia.org/wiki/Guard_(computer_science)>
