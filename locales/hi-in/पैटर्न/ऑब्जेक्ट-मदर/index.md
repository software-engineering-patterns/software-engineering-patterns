---
title: ऑब्जेक्ट मदर
slug: ऑब्जेक्ट-मदर
category: testing
kind: pattern
summary: तैयार, नामित test objects (जैसे “एक वफ़ादार ग्राहक” या “एक अतिदेय invoice”) के निर्माण को एक factory में एकत्र करें जिसे हर test बुला सके।
aliases:
  - ऑब्जेक्ट मदर
  - टेस्ट ऑब्जेक्ट फ़ैक्टरी
  - फ़िक्स्चर फ़ैक्टरी
  - Object Mother
  - Test object factory
  - Fixture factory
tags:
  - test-fixtures
  - test-data
  - unit-testing
  - test-readability
related:
  - टेस्ट-डेटा-बिल्डर
  - फ़्रेश-फ़िक्स्चर
  - शेयर्ड-फ़िक्स्चर
  - डमी-ऑब्जेक्ट
  - फ़ैक्टरी-मेथड
  - बिल्डर
  - चार-चरणीय-टेस्ट
  - नाज़ुक-टेस्ट
---
# ऑब्जेक्ट मदर

## सारांश

एक object mother एक test helper है, आमतौर पर factory फ़ंक्शनों की एक class या module, जो यादगार नामों के साथ पूरी तरह बने उदाहरण objects देता है: `CustomerMother.loyalCustomer()`, `InvoiceMother.overdueInvoice()`। tests उस प्रकार के object के लिए mother से पूछते हैं जिसकी उन्हें ज़रूरत है बजाय इसे field-दर-field बनाने के। setup सिकुड़ता है, उदाहरण टीम के लिए एक साझा शब्दावली बन जाते हैं, और objects के निर्माण में बदलाव सैकड़ों के बजाय एक जगह होते हैं।

## अन्य नाम

टेस्ट ऑब्जेक्ट फ़ैक्टरी (test object factory), फ़िक्स्चर फ़ैक्टरी (fixture factory)। Gerard Meszaros की शब्दावली में, एक object mother delegated setup के लिए उपयोग होने वाले creation methods का एक संग्रह है। Martin Fowler नोट करते हैं कि यह नाम सदी के मोड़ के आसपास एक Thoughtworks परियोजना पर गढ़ा गया।

## उद्देश्य

यथार्थवादी test objects के निर्माण को इरादा-प्रकट करने वाले factory methods के पीछे केंद्रीकृत करें, ताकि tests छोटे रहें, सुसंगत उदाहरण उपयोग करें, और constructors और आवश्यक fields में बदलावों से सुरक्षित रहें।

## समस्या

एक ordering platform में एक `OrderApprovalService` है जो ग्राहक के इतिहास के आधार पर तय करती है कि एक ऑर्डर को स्वीकृत, रोकना, या अस्वीकार करना है: वे कितने समय से ग्राहक हैं, उनका जीवनकाल ख़र्च, कोई अतिदेय invoices, और उनकी credit सीमा। एक `Customer` के पंद्रह fields हैं, उनमें से कई `Address` और `BillingProfile` जैसे नेस्टेड objects।

पहला test बीस पंक्तियों में एक ग्राहक बनाता है। दूसरा test उन बीस पंक्तियों को copy करता है और उनमें से दो बदलता है। चालीसवें test तक, छह files के पार, चालीस थोड़े अलग ग्राहक हैं, और कोई एक नज़र में नहीं बता सकता कि कौन से fields किस test के लिए मायने रखते हैं। फिर product टीम व्यावसायिक ग्राहकों के लिए `taxId` को आवश्यक बनाती है, और चालीस tests compile होना बंद कर देते हैं। उन्हें ठीक करने में एक दोपहर लगती है, और दो जगहों पर कोई नया field एक ऐसे मान से भरता है जो संयोग से बदल देता है कि test क्या जाँच रहा था।

दोहराव तीन तरह से चोट पहुँचाता है। tests लंबे हैं, इसलिए उनका मुद्दा छिपा है। निर्माण ज्ञान बिखरा है, इसलिए हर मॉडल बदलाव suite में लहरें फैलाता है। और उदाहरण असंगत हैं, इसलिए “एक सामान्य ग्राहक” का हर file में अलग मतलब है।

## संदर्भ और प्रभावी कारक

- **domain objects समृद्ध हैं।** यथार्थवादी objects के कई आवश्यक fields और नेस्टेड हिस्से हैं।
- **अधिकांश tests एक या दो attributes की परवाह करते हैं।** बाक़ी को बस वैध होना है।
- **निर्माण समय के साथ बदलता है।** नए आवश्यक fields, नाम बदली properties, और validation नियम नियमित रूप से आते हैं।
- **टीमें साझा उदाहरणों से लाभान्वित होती हैं।** पात्रों की एक परिचित मंडली (“नादिया, जिसने कल sign up किया”) tests और वार्तालापों को तेज़ बनाती है।
- **साझा उदाहरण युग्मन बनाते हैं।** जब कई tests एक तैयार object में सटीक डेटा पर निर्भर हैं, तो उस डेटा को बदलना जोखिम भरा है।
- **रूपांतर कई गुना होते हैं।** हर थोड़ा अलग object जिसकी एक test को ज़रूरत है आपको एक और factory method जोड़ने के लिए लुभाता है।

## समाधान

एक module या class बनाएँ, हर प्रमुख domain type के लिए एक, जिसके methods सुप्रसिद्ध परिदृश्यों का प्रतिनिधित्व करने वाले नए, वैध, पूरी तरह भरे objects लौटाते हैं। हर method को एक ऐसा नाम दें जो बताए कि object के बारे में क्या विशेष है, न कि यह कैसे बना है। tests mother को बुलाते हैं, फिर अगर उन्हें एक छोटा बदलाव चाहिए तो लौटाए object को समायोजित करते हैं।

प्रतिभागी हैं:

- **Object mother**: factory, उदाहरण के लिए `CustomerMother`, `newCustomer()`, `loyalCustomer()`, `customerWithOverdueInvoice()` जैसे methods के साथ।
- **तैयार objects (personas)**: वे नामित उदाहरण जो mother उत्पन्न करता है। Fowler उनकी तुलना उपयोगकर्ता-केंद्रित डिज़ाइन में personas से करते हैं: टीम सीखती है कि वे कौन हैं।
- **Test**: mother से objects माँगता है और केवल वह बताता है जो उसके अपने मामले के लिए मायने रखता है।
- **Domain classes**: वे production types जिनका निर्माण mother छिपाता है।

mother एक [Factory Method](https://en.wikipedia.org/wiki/Factory_method_pattern) संग्रह है, एक cache नहीं। हर कॉल एक ताज़ा object लौटाती है, इसलिए mother उपयोग करने वाले tests को फिर भी एक [फ़्रेश फ़िक्स्चर](../फ़्रेश-फ़िक्स्चर/) मिलता है बजाय संयोग से एक साझा करने के।

## संरचना

```mermaid
classDiagram
    class CustomerMother {
        +newCustomer() Customer
        +loyalCustomer() Customer
        +customerWithOverdueInvoice() Customer
        +businessCustomer() Customer
    }
    class OrderMother {
        +smallOrderFor(customer) Order
        +largeOrderFor(customer) Order
    }
    class Customer
    class Order
    class OrderApprovalServiceTest
    OrderApprovalServiceTest ..> CustomerMother : asks for personas
    OrderApprovalServiceTest ..> OrderMother
    CustomerMother ..> Customer : creates
    OrderMother ..> Order : creates
```

tests mothers पर निर्भर हैं, और mothers domain constructors पर निर्भर हैं। जब एक constructor बदलता है, तो केवल mothers को अद्यतन करना होता है। mothers एक-दूसरे को बुला सकते हैं, इसलिए `OrderMother.largeOrderFor` अपना ख़ुद का आविष्कार करने के बजाय `CustomerMother` से एक ग्राहक स्वीकार करता है।

## उदाहरण

domain types और परीक्षण के तहत सर्विस:

```typescript
export interface Address {
  line1: string;
  city: string;
  postalCode: string;
  country: string;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  kind: "consumer" | "business";
  taxId?: string;
  shippingAddress: Address;
  joinedOn: Date;
  lifetimeSpendCents: number;
  overdueInvoiceCount: number;
  creditLimitCents: number;
}

export interface Order {
  id: string;
  customerId: string;
  totalCents: number;
}

export type Decision = { outcome: "approve" } | { outcome: "hold" | "reject"; reason: string };

export class OrderApprovalService {
  constructor(private readonly today: () => Date) {}

  decide(customer: Customer, order: Order): Decision {
    if (customer.overdueInvoiceCount > 0) return { outcome: "reject", reason: "overdue invoices" };
    if (order.totalCents > customer.creditLimitCents) return { outcome: "hold", reason: "over credit limit" };

    const tenureDays = (this.today().getTime() - customer.joinedOn.getTime()) / 86_400_000;
    const isNew = tenureDays < 30;
    if (isNew && order.totalCents > 50_000) return { outcome: "hold", reason: "large first-month order" };

    return { outcome: "approve" };
  }
}
```

mothers। हर method एक नया object लौटाता है, एक वैध आधार-रेखा पर बना, और हर नाम बताता है कि वह persona दिलचस्प क्यों है। एक साझा clock तिथियों को स्थिर रखता है।

```typescript
export const TEST_TODAY = new Date("2026-09-15T12:00:00Z");
const daysAgo = (n: number) => new Date(TEST_TODAY.getTime() - n * 86_400_000);

let sequence = 0;
const nextId = (prefix: string) => `${prefix}_${++sequence}`;

export const CustomerMother = {
  /** Nadia: an ordinary consumer in good standing who joined about a year ago. */
  regularCustomer(): Customer {
    return {
      id: nextId("cus"),
      name: "Nadia Haddad",
      email: "nadia@example.com",
      kind: "consumer",
      shippingAddress: { line1: "12 Harbour Street", city: "Halifax", postalCode: "B3H 1A1", country: "CA" },
      joinedOn: daysAgo(380),
      lifetimeSpendCents: 120_000,
      overdueInvoiceCount: 0,
      creditLimitCents: 200_000,
    };
  },

  /** Signed up three days ago, no purchase history. */
  newCustomer(): Customer {
    return { ...this.regularCustomer(), name: "Leo Brandt", email: "leo@example.com", joinedOn: daysAgo(3), lifetimeSpendCents: 0 };
  },

  /** Long-standing, high spending, generous limit. */
  loyalCustomer(): Customer {
    return { ...this.regularCustomer(), joinedOn: daysAgo(2_000), lifetimeSpendCents: 4_500_000, creditLimitCents: 1_000_000 };
  },

  customerWithOverdueInvoice(): Customer {
    return { ...this.regularCustomer(), overdueInvoiceCount: 1 };
  },

  businessCustomer(): Customer {
    return { ...this.regularCustomer(), name: "Northwind Traders", kind: "business", taxId: "CA123456789RT0001" };
  },
};

export const OrderMother = {
  smallOrderFor(customer: Customer): Order {
    return { id: nextId("ord"), customerId: customer.id, totalCents: 4_999 };
  },
  largeOrderFor(customer: Customer): Order {
    return { id: nextId("ord"), customerId: customer.id, totalCents: 75_000 };
  },
};
```

tests लगभग उन व्यावसायिक नियमों की तरह पढ़ते हैं जिन्हें वे जाँचते हैं। जहाँ एक test को ऐसा रूपांतर चाहिए जो mother नहीं देता, वह एक field बदलता है और ऐसा कहता है।

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

const service = new OrderApprovalService(() => TEST_TODAY);

test("a regular customer's small order is approved", () => {
  const nadia = CustomerMother.regularCustomer();
  assert.deepEqual(service.decide(nadia, OrderMother.smallOrderFor(nadia)), { outcome: "approve" });
});

test("a brand-new customer's large order is held for review", () => {
  const leo = CustomerMother.newCustomer();
  assert.deepEqual(service.decide(leo, OrderMother.largeOrderFor(leo)), { outcome: "hold", reason: "large first-month order" });
});

test("a loyal customer's large order is approved", () => {
  const loyal = CustomerMother.loyalCustomer();
  assert.equal(service.decide(loyal, OrderMother.largeOrderFor(loyal)).outcome, "approve");
});

test("any overdue invoice means rejection, even for small orders", () => {
  const customer = CustomerMother.customerWithOverdueInvoice();
  assert.equal(service.decide(customer, OrderMother.smallOrderFor(customer)).outcome, "reject");
});

test("orders above the credit limit are held", () => {
  const customer = { ...CustomerMother.regularCustomer(), creditLimitCents: 10_000 }; // tweak: tight limit
  const order = { ...OrderMother.smallOrderFor(customer), totalCents: 12_000 };
  assert.deepEqual(service.decide(customer, order), { outcome: "hold", reason: "over credit limit" });
});
```

जब व्यवसाय व्यावसायिक ग्राहकों के लिए `taxId` को आवश्यक बनाता है, तो केवल `businessCustomer()` बदलता है। जब `Customer` एक आवश्यक `preferredLanguage` field प्राप्त करता है, तो केवल `regularCustomer()` बदलता है, और हर दूसरा persona अद्यतन विरासत में लेता है।

फिर भी, अंतिम test पर ध्यान दें। इसके बदलाव एक तैयार object पर spread syntax हैं। यह काम करता है, लेकिन अगर कई tests को कई रूपांतर चाहिए, तो mother या तो दर्जनों लगभग-दोहरे methods उगाता है (`regularCustomerWithLowLimit`, `regularCustomerInGermany`, `newBusinessCustomerWithLowLimit`) या tests तदर्थ बदलावों का ढेर लगाते हैं। वह बिंदु है जहाँ एक [टेस्ट डेटा बिल्डर](../टेस्ट-डेटा-बिल्डर/) बेहतर सेवा करता है: `aCustomer().joinedDaysAgo(3).withCreditLimit(10_000).build()`। कई टीमें दोनों को मिलाती हैं, mother methods के साथ जो पहले से configured builders लौटाते हैं।

## कब उपयोग करें

- कई files के पार कई tests को समान, वैध domain objects चाहिए।
- एक वैध object बनाने में कुछ पंक्तियों से अधिक लगता है, या नेस्टेड objects चाहिए।
- domain में स्वाभाविक, आवर्ती परिदृश्य हैं जिनके बारे में टीम बात करती है: नया ग्राहक, वफ़ादार ग्राहक, अतिदेय खाता, व्यावसायिक खाता।
- constructors या आवश्यक fields अक्सर बदलते हैं, और आप चाहते हैं कि वे बदलाव एक जगह समाहित हों।
- आप चाहते हैं कि tests व्यावसायिक नियमों की तरह पढ़ें, ऐसे setup के साथ जो बताए कि किस प्रकार का object शामिल है न कि यह कैसे बना है।

## कब उपयोग न करें

- हर test को attributes का एक अलग संयोजन चाहिए। एक [टेस्ट डेटा बिल्डर](../टेस्ट-डेटा-बिल्डर/) method विस्फोट के बिना संयोजनात्मक रूपांतर संभालता है।
- object सरल है, जैसे एक छोटा value object। test में एक literal एक helper की यात्रा से स्पष्ट है।
- parameter test के लिए अप्रासंगिक है। एक पूरी तरह भरे persona के बजाय एक [डमी ऑब्जेक्ट](../डमी-ऑब्जेक्ट/) पास करें जिसके विवरण ग़लत पढ़ने को आमंत्रित करते हैं।
- test के assertions mother के अंदर छिपे विवरणों पर निर्भर हैं (एक विशिष्ट credit सीमा, एक विशिष्ट join तिथि)। या तो उन विवरणों को test में बताएँ या एक builder उपयोग करें, वरना test एक “रहस्यमय” पूर्व-शर्त वाला एक obscure test बन जाता है।
- mother हर caller को वही instance देगा। वह इसे एक परिवर्तनशील [शेयर्ड फ़िक्स्चर](../शेयर्ड-फ़िक्स्चर/) में बदल देता है; इसके बजाय इसे ताज़ा objects लौटाने दें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| छोटा, पठनीय test setup | tests तैयार objects के अंदर सटीक डेटा से जुड़ते हैं |
| constructor और validation बदलावों को समाहित करने के लिए एक जगह | mothers कई लगभग-दोहरे methods जमा करने की प्रवृत्ति रखते हैं |
| टीम द्वारा साझा सुसंगत, यादगार उदाहरण | महत्वपूर्ण मान mother के अंदर छिपते हैं, पाठक की नज़र से बाहर |
| डिफ़ॉल्ट रूप से वैध objects उत्पन्न करता है, अवैध-fixture bugs घटाते हुए | तैयार objects को तदर्थ बदलना बिखरा setup फिर से लाता है |
| एक मौजूदा suite में क्रमिक रूप से अपनाना आसान | एक लोकप्रिय persona बदलना कई असंबंधित tests तोड़ सकता है |

केंद्रीय तनाव सुविधा बनाम स्पष्टता है। एक mother विवरण छिपाकर setup को सहज बनाता है, और ठीक यही समस्या है जब छिपे विवरण वही हों जिन पर एक test निर्भर है। mother के personas को स्थिर और नीरस रखें, कोई भी मान जिस पर एक assertion निर्भर है test में ही रखें, और जब रूपांतर बढ़े तो एक builder की ओर बढ़ें। एक नया जोड़ने के बजाय एक मौजूदा तैयार object को बदलने की Fowler की सलाह मंडली को छोटा और परिचित रखती है, और परिचितता पैटर्न के मूल्य का एक बड़ा हिस्सा है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हर बार नए objects लौटाएँ।** एक mother जो instances cache करता है tests के बीच परिवर्तनशील state साझा करता है।
- **personas को उससे नाम दें जो उन्हें विशेष बनाता है।** `customerWithOverdueInvoice` `customer3` से बेहतर है। persona नाम (नादिया, लियो) बातचीत में मदद करते हैं, लेकिन method नाम को फिर भी परिदृश्य बताना चाहिए।
- **एक आधार-रेखा से रूपांतर बनाएँ।** हर persona को `regularCustomer()` से व्युत्पन्न करें ताकि एक नया आवश्यक field एक बार जोड़ा जाए।
- **assertions में मानों को स्पष्ट करें।** अगर एक test जाँचता है कि कर योग का 20 प्रतिशत है, तो test में योग सेट करें भले ही mother एक दे देता।
- **समय और पहचान को स्थिर करें।** एक निश्चित “आज” और नियतात्मक IDs उपयोग करें ताकि persona की आयु और पहचानकर्ता runs के बीच न भटकें।
- **प्रति aggregate एक mother।** `CustomerMother`, `OrderMother`, `InvoiceMother`। सुसंगत graphs बनाने के लिए उन्हें एक-दूसरे को बुलाने दें।
- **builders की ओर बढ़ें।** जब एक mother को कई fields के लिए parameters चाहिए, तो उन methods को builder presets में बदलें: `CustomerMother.loyal()` एक builder लौटाता है जिसे आप `build()` से पहले समायोजित कर सकते हैं।

## ज्ञात उपयोग

- पीटर शू और स्टेफ़नी पंके ने परियोजना अनुभव के आधार पर XP Universe 2001 में एक paper में पैटर्न का वर्णन किया।
- रूबी का factory_bot (पहले factory_girl) नामित factories और traits उपयोग करता है जो object mothers की भूमिका निभाते हैं, builder-शैली overrides के साथ मिलाकर।
- पाइथन का factory_boy और Fishery जैसी JavaScript libraries घोषणात्मक factories देती हैं जो object mother और builder विचारों को मिलाती हैं।
- रेल्स YAML fixtures records को उसी persona भावना में यादगार नाम देते हैं (`users(:david)`), हालाँकि ताज़ा objects के बजाय एक साझा, डेटाबेस-समर्थित fixture के रूप में।

## संबंधित पैटर्न

- [टेस्ट डेटा बिल्डर](../टेस्ट-डेटा-बिल्डर/): मुख्य विकल्प, fluent overrides के साथ रूपांतर संभालता है; अक्सर mothers के साथ मिलाया जाता है।
- [फ़्रेश फ़िक्स्चर](../फ़्रेश-फ़िक्स्चर/): एक mother fresh fixtures बनाने के लिए एक delegated-setup उपकरण है।
- [शेयर्ड फ़िक्स्चर](../शेयर्ड-फ़िक्स्चर/): एक mother वह बन जाता है अगर यह instances cache करे; इससे बचें।
- [डमी ऑब्जेक्ट](../डमी-ऑब्जेक्ट/): सही विकल्प जब एक parameter अप्रासंगिक है, एक पूरे persona के बजाय।
- [फ़ैक्टरी मेथड](../फ़ैक्टरी-मेथड/): वह creational विचार जिसे एक mother test डेटा पर लागू करता है।
- [बिल्डर](../बिल्डर/): test data builders के पीछे का creational पैटर्न।
- [चार-चरणीय टेस्ट](../चार-चरणीय-टेस्ट/): mothers setup चरण को छोटा करते हैं।
- [नाज़ुक टेस्ट](../नाज़ुक-टेस्ट/): वह जोखिम जब कई tests तैयार objects की सटीक सामग्री पर निर्भर हों।

## संदर्भ और आगे पढ़ने के लिए

- Peter Schuh और Stephanie Punke, “ObjectMother: Easing Test Object Creation in XP”, XP Universe, 2001।
- Martin Fowler, “ObjectMother”, martinfowler.com, 2006। <https://martinfowler.com/bliki/ObjectMother.html>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007। creation methods और delegated setup को कवर करती है। <https://www.informit.com/store/xunit-test-patterns-refactoring-test-code-9780131495050>
- Gerard Meszaros, “Creation Method”, xunitpatterns.com। <http://xunitpatterns.com/Creation%20Method.html>
- Nat Pryce, “Test Data Builders: an alternative to the Object Mother pattern”, natpryce.com, 2007।
- Steve Freeman और Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009, अध्याय 22, “Constructing Complex Test Data”। <http://www.growing-object-oriented-software.com/>
- Martin Fowler, “TestDouble”, martinfowler.com, 2006। <https://martinfowler.com/bliki/TestDouble.html>
- Microsoft, “Unit testing best practices for .NET”, Microsoft Learn। <https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-best-practices>
