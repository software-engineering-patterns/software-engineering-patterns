---
title: टेस्ट स्पाई
slug: टेस्ट-स्पाई
category: testing
kind: pattern
summary: एक निर्भरता का स्थान लें, परीक्षण के तहत कोड द्वारा इसे की गई हर कॉल दर्ज करें, और test को बाद में उन कॉलों का निरीक्षण करने दें।
aliases:
  - टेस्ट स्पाई
  - स्पाई
  - दर्ज करने वाला डबल
  - Test Spy
  - Spy
  - Recording double
tags:
  - test-doubles
  - unit-testing
  - xunit-patterns
  - behavior-verification
related:
  - टेस्ट-डबल
  - मॉक-ऑब्जेक्ट
  - टेस्ट-स्टब
  - फ़ेक-ऑब्जेक्ट
  - डमी-ऑब्जेक्ट
  - अरेंज-एक्ट-असर्ट
  - कस्टम-असर्शन
  - ऑब्ज़र्वर
---
# टेस्ट स्पाई

## सारांश

एक test spy परीक्षण के तहत कोड की एक निर्भरता को बदलता है और चुपचाप दर्ज करता है कि इसे कैसे बुलाया गया: कौन से methods, किन arguments के साथ, कितनी बार, किस क्रम में। कोड चलने के बाद, test उस रिकॉर्ड को पढ़ता है और सामान्य assertions के साथ उस पर assert करता है। spies उन दुष्प्रभावों को जाँचने का सबसे सीधा तरीक़ा हैं जो एक लौटाए मान में कोई निशान नहीं छोड़ते, जैसे एक भेजा गया email, एक प्रकाशित घटना, या एक उत्सर्जित metric।

## अन्य नाम

स्पाई (spy), दर्ज करने वाला डबल (recording double)। Gerard Meszaros ने *xUnit Test Patterns* में इसे [test double](https://en.wikipedia.org/wiki/Test_double) के पाँच प्रकारों में से एक के रूप में नाम दिया। mocking libraries शब्दावली को धुँधला करती हैं: Jest का `jest.fn()` और Vitest का `vi.fn()` spies बनाते हैं, Sinon उन्हें स्पष्ट रूप से spies कहता है, और Mockito की `verify` शैली spy-जैसी है भले ही objects को mocks कहा जाता है।

## उद्देश्य

system under test (SUT) के अप्रत्यक्ष outputs पकड़ें, यानी वे कॉलें जो यह दूसरे घटकों को करता है, ताकि test उन्हें बाद में, assertion चरण में, उन्हीं उपकरणों से सत्यापित कर सके जो यह बाक़ी सब के लिए उपयोग करता है।

## समस्या

एक refund सर्विस तीन काम करती है जब एक refund स्वीकृत होता है: यह भुगतान gateway से पैसा लौटाने को कहती है, यह ग्राहक को email से बताती है, और यह एक audit रिकॉर्ड लिखती है। method केवल refund की ID लौटाता है।

पहला test लौटाया मान जाँचता है और पास होता है। एक महीने बाद, एक refactoring email कॉल को एक शाखा के अंदर ले जाती है जो केवल आंशिक refunds के लिए चलती है, और पूर्ण refunds ग्राहकों को सूचित करना बंद कर देते हैं। हर test अभी भी हरा है, क्योंकि कोई test email नहीं देख सकता। आवश्यकता “ग्राहक को सूचित करें” कभी परखी ही नहीं गई: Meszaros इसे एक अपरीक्षित आवश्यकता कहते हैं।

आप एक वास्तविक email inbox पर assert कर सकते हैं, लेकिन वह धीमा और नाज़ुक है। आप act चरण से पहले अपेक्षाओं के साथ सेट एक [मॉक ऑब्जेक्ट](../मॉक-ऑब्जेक्ट/) उपयोग कर सकते हैं, लेकिन तब test उल्टा पढ़ता है: assertions पहले आते हैं, और जब mock विफल होता है तो यह एक स्पष्ट अंतर के बजाय एक “अप्रत्याशित कॉल” के बारे में संदेश के साथ SUT के अंदर गहरे विफल होता है। और कुछ विवरण पहले से जानने योग्य नहीं हैं। email में refund ID है, जिसे SUT उत्पन्न करता है, इसलिए एक पहले से अपेक्षा सटीक arguments सूचीबद्ध नहीं कर सकती।

## संदर्भ और प्रभावी कारक

- **दुष्प्रभाव मायने रखते हैं।** कई आवश्यकताएँ इस बारे में हैं कि एक इकाई कहीं और क्या कारण बनती है, न कि यह क्या लौटाती है।
- **tests arrange, act, assert के रूप में सबसे अच्छे पढ़ते हैं।** सत्यापन action के बाद, दूसरे assertions के बगल में होता है।
- **कुछ arguments अप्रत्याशित हैं।** उत्पन्न IDs, timestamps, और गणना किए योग बाद में जाँचना आसान है, उन्हें निकालकर और SUT के दूसरे outputs से तुलना करके।
- **अति-सत्यापन tests को नाज़ुक बनाता है।** हर दर्ज कॉल जिस पर आप assert करते हैं कार्यान्वयन के बारे में एक दावा है। बहुत अधिक पर assert करें और refactoring tests तोड़ती है।
- **विफलताएँ पठनीय होनी चाहिए।** एक test विफलता जो दिखाती है “`ana@example.com` को एक email अपेक्षित, शून्य मिले” SUT के अंदर से एक stack trace से कहीं अधिक मूल्यवान है।
- **SUT exceptions निगल सकता है।** अगर SUT अपनी निर्भरताओं से त्रुटियाँ पकड़ता है, तो एक अप्रत्याशित कॉल पर throw करने वाला mock विफलता को कभी सामने नहीं ला सकता।

## समाधान

एक double बनाएँ जो निर्भरता का interface लागू करता है, हर कॉल को एक सूची में दर्ज करता है जिसे test पढ़ सके, और कुछ हानिरहित लौटाता है (या, एक [टेस्ट स्टब](../टेस्ट-स्टब/) के साथ मिलाकर, कुछ configured)। इसे SUT में स्थापित करें, action चलाएँ, फिर रिकॉर्डिंग से पूछें और उस पर assert करें।

प्रतिभागी हैं:

- **System under test**: वह कोड जिसकी बाहर जाने वाली कॉलें आप सत्यापित करना चाहते हैं।
- **Depended-on component (DOC)**: वह interface जिसे SUT बुलाता है, उदाहरण के लिए `CustomerNotifier`।
- **Test spy**: DOC का एक कार्यान्वयन जो कॉलें दर्ज करता है। Meszaros रिकॉर्डिंग उजागर करने वाले accessors को एक retrieval interface कहते हैं।
- **Test method**: spy व्यवस्थित करता है, SUT का अभ्यास करता है, और दर्ज कॉलों पर assert करता है।

एक mock object से अंतर यह है कि सत्यापन कब और कहाँ होता है। एक mock को पहले से बताया जाता है कि क्या अपेक्षा करनी है और यह run के दौरान या अंत में जाँचता है, अक्सर SUT के अंदर से throw करते हुए। एक spy कुछ अपेक्षा नहीं करता; यह एक निष्क्रिय अवलोकन बिंदु है, और test बाद में सारा निर्णय करता है।

## संरचना

```mermaid
sequenceDiagram
    participant T as Test
    participant S as RefundService (SUT)
    participant N as NotifierSpy
    T->>N: create spy
    T->>S: construct with spy
    T->>S: approveRefund(request)
    S->>N: refundIssued(email, refundId, amount)
    N-->>N: record call
    S-->>T: refundId
    T->>N: read recorded calls
    T->>T: assert on calls and return value
```

test spy का स्वामी है और इसे SUT को सौंपता है। act चरण के दौरान, SUT spy को ऐसे बुलाता है जैसे यह वास्तविक notifier हो, और spy हर कॉल को अपने log में लिखता है। assert चरण में test log पढ़ता है और इसकी तुलना उससे करता है जिसकी यह अपेक्षा करता है, अक्सर SUT द्वारा लौटाए मानों (यहाँ, refund ID) की प्रति-जाँच करते हुए।

## उदाहरण

SUT और इसकी निर्भरताएँ:

```typescript
export interface PaymentGateway {
  refund(paymentId: string, amountCents: number): Promise<{ refundId: string }>;
}

export interface CustomerNotifier {
  refundIssued(email: string, details: { refundId: string; amountCents: number; currency: string }): Promise<void>;
}

export interface AuditLog {
  record(event: { type: string; actor: string; subjectId: string; at: Date }): void;
}

export interface RefundRequest {
  paymentId: string;
  customerEmail: string;
  amountCents: number;
  currency: string;
  approvedBy: string;
}

export class RefundService {
  constructor(
    private readonly gateway: PaymentGateway,
    private readonly notifier: CustomerNotifier,
    private readonly audit: AuditLog,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async approveRefund(request: RefundRequest): Promise<string> {
    const { refundId } = await this.gateway.refund(request.paymentId, request.amountCents);
    await this.notifier.refundIssued(request.customerEmail, {
      refundId,
      amountCents: request.amountCents,
      currency: request.currency,
    });
    this.audit.record({ type: "refund.approved", actor: request.approvedBy, subjectId: refundId, at: this.now() });
    return refundId;
  }
}
```

एक हाथ से लिखा spy एक छोटी class है। यह अक्सर सबसे स्पष्ट विकल्प है क्योंकि इसका retrieval interface domain की भाषा बोल सकता है।

```typescript
export class NotifierSpy implements CustomerNotifier {
  readonly refundNotices: Array<{ email: string; refundId: string; amountCents: number; currency: string }> = [];

  async refundIssued(email: string, details: { refundId: string; amountCents: number; currency: string }): Promise<void> {
    this.refundNotices.push({ email, ...details });
  }
}
```

एक बार के फ़ंक्शनों के लिए, एक सामान्य, typed spy फ़ंक्शन boilerplate से बचाता है। यह मोटे तौर पर वही है जो `jest.fn()` और `vi.fn()` करते हैं, उनकी कई अतिरिक्त सुविधाओं के बिना।

```typescript
export interface SpyFn<A extends unknown[], R> {
  (...args: A): R;
  readonly calls: ReadonlyArray<A>;
}

export function createSpy<A extends unknown[], R>(impl: (...args: A) => R): SpyFn<A, R> {
  const calls: A[] = [];
  const spy = (...args: A): R => {
    calls.push(args);
    return impl(...args);
  };
  return Object.assign(spy, { calls });
}
```

tests। gateway एक stub है (यह एक अप्रत्यक्ष इनपुट, refund ID, देता है); notifier और audit log spies हैं (वे अप्रत्यक्ष outputs पकड़ते हैं)।

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

const request: RefundRequest = {
  paymentId: "pay_9001",
  customerEmail: "ana@example.com",
  amountCents: 4_500,
  currency: "EUR",
  approvedBy: "agent_17",
};

function setUp() {
  const gateway: PaymentGateway = { refund: async () => ({ refundId: `re_${Math.random().toString(36).slice(2)}` }) };
  const notifier = new NotifierSpy();
  const record = createSpy((_event: Parameters<AuditLog["record"]>[0]) => {});
  const service = new RefundService(gateway, notifier, { record }, () => new Date("2026-05-01T09:30:00Z"));
  return { service, notifier, record };
}

test("approving a refund tells the customer exactly once, with the refund ID", async () => {
  const { service, notifier } = setUp();

  const refundId = await service.approveRefund(request);

  assert.deepEqual(notifier.refundNotices, [
    { email: "ana@example.com", refundId, amountCents: 4_500, currency: "EUR" },
  ]);
});

test("approving a refund writes an audit record naming the approver", async () => {
  const { service, record } = setUp();

  const refundId = await service.approveRefund(request);

  assert.equal(record.calls.length, 1);
  const [event] = record.calls[0];
  assert.equal(event.type, "refund.approved");
  assert.equal(event.actor, "agent_17");
  assert.equal(event.subjectId, refundId);
});
```

ध्यान दें कि पहला test अप्रत्याशित refund ID को कैसे संभालता है: यह SUT द्वारा लौटाया मान लेता है और इसे अपेक्षित notice में उपयोग करता है। act चरण से पहले configured एक mock argument matchers के बिना ऐसा नहीं कर सकता।

## कब उपयोग करें

- एक आवश्यकता एक दुष्प्रभाव के बारे में है: एक संदेश भेजा गया, एक घटना प्रकाशित हुई, एक log या metric लिखा गया, एक cache अमान्य किया गया।
- आप चाहते हैं कि assertions act चरण के बाद दिखें, उस क्रम में जिसकी एक पाठक अपेक्षा करता है।
- arguments में ऐसे मान हैं जो आप केवल SUT के चलने के बाद जानते हैं, जैसे उत्पन्न IDs या timestamps।
- SUT अपनी निर्भरताओं से exceptions पकड़ता है, इसलिए अप्रत्याशित कॉलों पर throw करने वाला एक mock चुप करा दिया जाएगा।
- कॉल दूसरे thread पर, एक callback में, या एक framework के अंदर होती है, जहाँ double के अंदर से तेज़ विफलता test runner तक नहीं पहुँचेगी।
- आपको “नहीं बुलाया गया” को उतनी ही स्पष्टता से जाँचना है जितना “बुलाया गया”: एक ख़ाली रिकॉर्डिंग पर assert करना आसान है।

## कब उपयोग न करें

- परिणाम SUT के लौटाए मान या state में दिखता है। इसके बजाय उस पर assert करें; यह test को कार्यान्वयन से कहीं कम जोड़ता है।
- निर्भरता एक query है जो SUT में डेटा खिलाती है। एक [टेस्ट स्टब](../टेस्ट-स्टब/) उपयोग करें; यह assert करना कि एक read हुआ लगभग हमेशा अधिक-निर्दिष्टीकरण है।
- SUT निर्भरता के साथ एक stateful वार्तालाप करता है। एक [फ़ेक ऑब्जेक्ट](../फ़ेक-ऑब्जेक्ट/) आपको कॉलों के बजाय परिणामी state पर assert करने देता है।
- protocol स्वयं आवश्यकता है और कई कॉलों का क्रम सख़्ती से मायने रखता है। क्रमबद्ध अपेक्षाओं वाला एक [मॉक ऑब्जेक्ट](../मॉक-ऑब्जेक्ट/), या एक समर्पित protocol test, इसे अधिक सीधे कह सकता है।
- परीक्षण के तहत पथ पर निर्भरता उपयोग नहीं होती। एक [डमी ऑब्जेक्ट](../डमी-ऑब्जेक्ट/) पास करें।
- आप स्वयं SUT के निजी methods पर spy करने के लिए लालायित हैं। वह कार्यान्वयन परखता है, व्यवहार नहीं; इसके बजाय पुनर्संरचना करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| अदृश्य दुष्प्रभावों को परखने योग्य बनाता है | हर asserted कॉल test को इससे जोड़ती है कि SUT कैसे बना है |
| सत्यापन को assert चरण में रखता है, इसलिए tests ऊपर से नीचे पढ़ते हैं | अति-सत्यापन आसान है: हर कॉल पर assert करना tests को नाज़ुक बनाता है |
| बाद में जाँचकर अप्रत्याशित arguments को संभालता है | विफलताएँ देर से सामने आती हैं, SUT के चलने के बाद, दोषपूर्ण कॉल पर नहीं |
| काम करता है जब SUT exceptions निगलता है या कोड asynchronously चलाता है | सामान्य spies ढीले typed कॉलें दर्ज करते हैं जब तक आप typing में निवेश न करें |
| हाथ से लिखे spies एक पठनीय, domain-विशिष्ट retrieval interface देते हैं | आंशिक वास्तविक objects पर spying वास्तविक और दर्ज व्यवहार को भ्रामक रूप से मिलाती है |

केंद्रीय तनाव दृश्यता बनाम युग्मन है। एक spy आपको वह सब देखने देता है जो SUT अपने पड़ोसियों से कहता है, और प्रलोभन सब जाँचने का है। केवल उन बाहर जाने वाली कॉलों को जाँचें जो बाहरी दुनिया के साथ इकाई के अनुबंध का हिस्सा हैं, वे जिन्हें एक product owner आवश्यकताओं के रूप में पहचानेगा (“ग्राहक को सूचित किया जाता है”), और आकस्मिक कॉलों को बिना assert छोड़ दें। *Growing Object-Oriented Software, Guided by Tests* में Freeman और Pryce का दिशानिर्देश, “queries की अनुमति दें; commands की अपेक्षा करें”, spies पर भी उतना ही लागू होता है: reads को स्वतंत्र रूप से होने दें और केवल उन कॉलों को सत्यापित करें जो दुनिया बदलती हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **domain-आकार की retrieval को प्राथमिकता दें।** `notifier.refundNotices` `notifier.calls[0][1].details` से बेहतर पढ़ता है। जब वही जाँचें दोहराई जाएँ तो सामान्य spies को एक [कस्टम असर्शन](../कस्टम-असर्शन/) में लपेटें।
- **छोटी होने पर पूरी कॉल सूची पर assert करें।** एक-तत्व array के विरुद्ध `deepEqual` “दो बार बुलाया गया” और “ग़लत arguments” दोनों पकड़ता है।
- **stubbing के साथ जान-बूझकर मिलाएँ।** एक spy configured मान भी लौटा सकता है, जो इसे एक दर्ज करने वाला stub बनाता है। यह ठीक है, लेकिन test के शब्दों में दोनों भूमिकाओं को स्पष्ट रखें।
- **Self Shunt।** Meszaros और अन्य एक रूपांतर का वर्णन करते हैं जहाँ test class स्वयं निर्भरता interface लागू करती है और SUT को `this` पास करती है। TypeScript में, test के अंदर एक object literal आमतौर पर वही उद्देश्य अधिक स्वच्छता से पूरा करता है।
- **वास्तविक objects पर spying।** `jest.spyOn` और `vi.spyOn` एक वास्तविक method को लपेटते हैं और फिर भी आगे बुलाते हुए कॉलें दर्ज करते हैं। इसे कम उपयोग करें; बाद में मूल पुनर्स्थापित करें (`mockRestore`) वरना spy बाद के tests में लीक होता है।
- **tests के बीच reset करें।** module स्तर पर बना एक spy tests के पार कॉलें जमा करता है। हर test के अंदर spies बनाएँ या उन्हें एक `beforeEach` hook में reset करें, एक [फ़्रेश फ़िक्स्चर](../फ़्रेश-फ़िक्स्चर/) के अनुरूप।

## ज्ञात उपयोग

- जेस्ट का `jest.fn()` और `jest.spyOn()` बाद के assertions के लिए `mock.calls` और `mock.results` में कॉलें दर्ज करते हैं।
- वाइटेस्ट का `vi.fn()` और `vi.spyOn()` वही मॉडल देते हैं।
- साइनन.जेएस JavaScript के लिए स्वतंत्र spies देता है, `calledWith` जैसे कॉल-निरीक्षण methods के साथ।
- जावा के लिए मॉकिटो act चरण के बाद `verify` के साथ spy-शैली सत्यापन का समर्थन करता है, और arguments निकालने के लिए `ArgumentCaptor`।
- पाइथन का `unittest.mock.Mock` बाद के assertions के लिए `call_args_list` दर्ज करता है।

## संबंधित पैटर्न

- [टेस्ट डबल](../टेस्ट-डबल/): छत्र शब्द; एक spy वह double है जो बाहर जाने वाली कॉलें दर्ज करता है।
- [मॉक ऑब्जेक्ट](../मॉक-ऑब्जेक्ट/): बाहर जाने वाली कॉलें भी सत्यापित करता है, लेकिन act चरण से पहले सेट अपेक्षाओं के विरुद्ध।
- [टेस्ट स्टब](../टेस्ट-स्टब/): अप्रत्यक्ष इनपुट नियंत्रित करता है; spies अप्रत्यक्ष outputs देखते हैं, और एक double अक्सर दोनों करता है।
- [फ़ेक ऑब्जेक्ट](../फ़ेक-ऑब्जेक्ट/): एक काम करने वाला कार्यान्वयन; tests दर्ज कॉलों के बजाय इसकी state पर assert करते हैं।
- [डमी ऑब्जेक्ट](../डमी-ऑब्जेक्ट/): कभी बुलाया ही नहीं जाता; अगर एक dummy कॉलें प्राप्त करने लगे, तो आपको शायद एक spy या stub चाहिए।
- [अरेंज-एक्ट-असर्ट](../अरेंज-एक्ट-असर्ट/): वह test आकार जिसका spies स्वाभाविक रूप से समर्थन करते हैं।
- [कस्टम असर्शन](../कस्टम-असर्शन/): एक spy की रिकॉर्डिंग पर दोहराई जाँचों को पैकेज करता है।
- [ऑब्ज़र्वर](../ऑब्ज़र्वर/): एक spy अक्सर बस SUT की घटनाओं की सदस्यता लेने वाला एक test observer है।

## संदर्भ और आगे पढ़ने के लिए

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007। <https://www.informit.com/store/xunit-test-patterns-refactoring-test-code-9780131495050>
- Gerard Meszaros, “Test Spy”, xunitpatterns.com। <http://xunitpatterns.com/Test%20Spy.html>
- Martin Fowler, “Mocks Aren't Stubs”, martinfowler.com, 2007। <https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler, “TestDouble”, martinfowler.com, 2006। <https://martinfowler.com/bliki/TestDouble.html>
- Steve Freeman और Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009। <http://www.growing-object-oriented-software.com/>
- Titus Winters, Tom Manshreck, और Hyrum Wright (संपादक), *Software Engineering at Google*, O'Reilly, 2020, अध्याय 13, “Test Doubles”। <https://abseil.io/resources/swe-book/html/ch13.html>
- Jest दस्तावेज़ीकरण, “Mock Functions”। <https://jestjs.io/docs/mock-function-api>
- Vitest दस्तावेज़ीकरण, “Vi”। <https://vitest.dev/api/vi.html>
- Wikipedia, “Test double”। <https://en.wikipedia.org/wiki/Test_double>
