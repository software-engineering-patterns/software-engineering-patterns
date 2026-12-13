---
title: टेस्ट डबल
slug: टेस्ट-डबल
category: testing
kind: pattern
summary: परीक्षण के तहत कोड के एक वास्तविक सहयोगी को test के लिए बनाए एक स्थानापन्न object से बदलें, ताकि आप इसके इनपुट नियंत्रित कर सकें, इसके outputs देख सकें, और test को तेज़ और नियतात्मक रख सकें।
aliases:
  - टेस्ट डबल
  - परीक्षण स्थानापन्न
  - प्रतिरूपक
  - Test Double
  - Test stand-in
  - Imposter
tags:
  - unit-testing
  - isolation
  - xunit
  - dependency-injection
related:
  - डमी-ऑब्जेक्ट
  - टेस्ट-स्टब
  - टेस्ट-स्पाई
  - मॉक-ऑब्जेक्ट
  - फ़ेक-ऑब्जेक्ट
  - डिपेंडेंसी-इंजेक्शन
  - सीम
  - सर्विस-वर्चुअलाइज़ेशन
---
# टेस्ट डबल

## सारांश

एक test double कोई भी object है जो एक test के दौरान एक वास्तविक निर्भरता का स्थान लेता है, उसी तरह जैसे एक stunt double एक अभिनेता का स्थान लेता है। Gerard Meszaros ने यह शब्द पाँच अधिक विशिष्ट प्रकारों के लिए एक छत्र के रूप में गढ़ा: [डमी ऑब्जेक्ट](../डमी-ऑब्जेक्ट/), [टेस्ट स्टब](../टेस्ट-स्टब/), [टेस्ट स्पाई](../टेस्ट-स्पाई/), [मॉक ऑब्जेक्ट](../मॉक-ऑब्जेक्ट/), और [फ़ेक ऑब्जेक्ट](../फ़ेक-ऑब्जेक्ट/)। यह जानना कि आपको कौन सा चाहिए, और ऐसा कहना, tests को स्पष्ट बनाता है और हर चीज़ को “mock” कहने की आम आदत को रोकता है।

## अन्य नाम

परीक्षण स्थानापन्न (test stand-in), प्रतिरूपक (imposter)। अनौपचारिक बातचीत में कई developers हर प्रकार के double के लिए “mock” कहते हैं, और कई libraries अपने double-बनाने वाले फ़ंक्शनों को `mock` नाम देती हैं चाहे double कुछ भी करे। वह ढीला उपयोग वही भ्रम है जिसे ठीक करने के लिए इस पैटर्न की शब्दावली बनाई गई थी।

## उद्देश्य

system under test (SUT) को उन सहयोगियों से अलग करें जो धीमे, अनियतात्मक, अनुपलब्ध, एक दी गई state में रखने में कठिन हैं, या जिनके दुष्प्रभाव आप निरीक्षण नहीं कर सकते, एक test की अवधि के लिए उन objects को प्रतिस्थापित करके जिन्हें आप पूरी तरह नियंत्रित करते हैं।

## समस्या

एक store की password reset सर्विस email से एक उपयोगकर्ता खोजती है, एक one-time token बनाती है, इसे सहेजती है, एक reset link email करती है, और एक audit प्रविष्टि लिखती है। production में, उपयोगकर्ता lookup एक डेटाबेस पर जाता है, email एक third-party provider से जाता है, audit log एक सुरक्षा सिस्टम पर stream होता है, और token की समाप्ति वर्तमान समय पर निर्भर है।

वास्तविक सहयोगियों के साथ इसका unit test करने की कोशिश करें। हर test को एक seeded डेटाबेस चाहिए। हर run वास्तविक email भेजता है, जिसकी लागत पैसा है और जो test inbox के स्वामी को परेशान करता है। समाप्ति assertion flaky है क्योंकि कॉल और जाँच के बीच घड़ी चलती है। आप provider को बंद किए बिना “email provider बंद है” परख नहीं सकते। और जब आप जानना चाहते हैं कि क्या एक email भेजा गया, तो पूछने को कुछ नहीं: वास्तविक mailer `void` लौटाता है और संदेश चला गया।

आपको उन सहयोगियों की जगह पर स्थानापन्न रखने का एक तरीक़ा चाहिए: जो आपके चुने प्रश्नों का उत्तर दें, याद रखें कि उनसे क्या पूछा गया, और microseconds में चलें।

## संदर्भ और प्रभावी कारक

- **वास्तविक निर्भरताएँ धीमी या अनुपलब्ध हैं।** डेटाबेस, networks, और third-party APIs tests को धीमा, flaky, और वातावरणों पर निर्भर बनाते हैं।
- **कुछ परिणाम अदृश्य हैं।** एक method जो एक email भेजता है या एक घटना प्रकाशित करता है SUT में assert करने को कुछ नहीं छोड़ता; प्रभाव एक सहयोगी में होता है।
- **कुछ इनपुट उत्पन्न करना कठिन है।** त्रुटि प्रतिक्रियाएँ, timeouts, और किनारे-मामले डेटा को माँग पर एक वास्तविक सिस्टम से निकालना कठिन है।
- **doubles झूठ बोल सकते हैं।** एक स्थानापन्न जो वास्तविक चीज़ से अलग व्यवहार करता है ऐसे tests उत्पन्न करता है जो पास होते हैं जबकि production विफल होता है।
- **कार्यान्वयन से युग्मन चोट पहुँचाता है।** हर आंतरिक कॉल जाँचने वाले doubles tests को हानिरहित refactorings पर विफल करते हैं; [नाज़ुक टेस्ट](../नाज़ुक-टेस्ट/) देखें।
- **SUT को एक विकल्प स्वीकार करना होगा।** आप एक सहयोगी को केवल तब बदल सकते हैं जब कोड आपको ऐसा करने की एक जगह दे।

## समाधान

SUT को उसके सहयोगी बाहर से दें, एक constructor parameter, एक फ़ंक्शन argument, या दूसरे [सीम](../सीम/) के ज़रिए, और tests में ऐसे objects पास करें जो वही interface लागू करते हैं लेकिन test के लिए बने हैं। [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/) वह seam बनाने का सामान्य तरीक़ा है।

फिर इस आधार पर double का प्रकार चुनें कि test को सहयोगी से क्या चाहिए:

- **Dummy Object**: केवल एक parameter सूची को संतुष्ट करने के लिए पास किया; वास्तव में कभी उपयोग नहीं होता। अगर यह उपयोग होता है, तो test विफल होना चाहिए।
- **Test Stub**: SUT की कॉलों को तैयार उत्तर देता है, इसके *अप्रत्यक्ष इनपुट* (सहयोगियों से प्राप्त मान) नियंत्रित करने के लिए।
- **Test Spy**: प्राप्त कॉलों को दर्ज करता है, ताकि test बाद में SUT के *अप्रत्यक्ष outputs* (सहयोगियों को की गई कॉलें) का निरीक्षण कर सके।
- **Mock Object**: पहले से उन कॉलों के साथ configured होता है जो इसे प्राप्त होनी चाहिए, और उन्हें स्वयं सत्यापित करता है, एक अप्रत्याशित या अनुपस्थित कॉल पर test को विफल करते हुए।
- **Fake Object**: एक काम करने वाला, सरलीकृत कार्यान्वयन, जैसे एक in-memory repository, जो इसकी लागत के बिना वास्तविक चीज़ की तरह व्यवहार करता है।

एक मोटा मार्गदर्शक: stubs और fakes SUT को खिलाते हैं; spies और mocks इस पर नज़र रखते हैं। एक अकेला हाथ से लिखा double कई भूमिकाएँ निभा सकता है, और कई library “mocks” वास्तव में spies हैं जो stub भी कर सकते हैं। मायने यह रखता है कि test का इरादा स्पष्ट हो।

## संरचना

```mermaid
classDiagram
    class PasswordResetService {
        +requestReset(email) Promise~void~
    }
    class Mailer {
        <<interface>>
        +send(message) Promise~void~
    }
    class SmtpMailer {
        +send(message) Promise~void~
    }
    class SpyMailer {
        +sent: EmailMessage[]
        +send(message) Promise~void~
    }
    PasswordResetService --> Mailer : depends on
    Mailer <|.. SmtpMailer : production
    Mailer <|.. SpyMailer : test double
```

SUT एक interface पर निर्भर है, एक ठोस सहयोगी पर नहीं। production wiring वास्तविक कार्यान्वयन पास करती है; tests एक double पास करते हैं। क्योंकि double उसी type को संतुष्ट करता है, SUT अंतर नहीं बता सकता, जो पूरा मुद्दा है। आरेख एक निर्भरता दिखाता है; व्यवहार में SUT की हर निर्भरता को वह प्रकार का double मिलता है जिसकी test को ज़रूरत है।

## उदाहरण

password reset सर्विस पाँच सहयोगियों पर निर्भर है, सभी constructor के ज़रिए पास किए गए:

```typescript
// password-reset.ts
export interface User { id: string; email: string }
export interface ResetToken { value: string; userId: string; expiresAt: Date }
export interface EmailMessage { to: string; subject: string; body: string }

export interface UserDirectory { findByEmail(email: string): Promise<User | undefined> }
export interface TokenStore {
  save(token: ResetToken): Promise<void>;
  find(value: string): Promise<ResetToken | undefined>;
}
export interface Mailer { send(message: EmailMessage): Promise<void> }
export interface AuditLog { record(event: string, details: Record<string, string>): void }
export interface Clock { now(): Date }

export class PasswordResetService {
  constructor(
    private readonly users: UserDirectory,
    private readonly tokens: TokenStore,
    private readonly mailer: Mailer,
    private readonly audit: AuditLog,
    private readonly clock: Clock,
    private readonly newTokenValue: () => string = () => crypto.randomUUID(),
  ) {}

  async requestReset(email: string): Promise<void> {
    const user = await this.users.findByEmail(email.trim().toLowerCase());
    if (!user) return; // never reveal whether an account exists

    const token: ResetToken = {
      value: this.newTokenValue(),
      userId: user.id,
      expiresAt: new Date(this.clock.now().getTime() + 30 * 60_000),
    };
    await this.tokens.save(token);
    await this.mailer.send({
      to: user.email,
      subject: "Reset your password",
      body: `Use this link within 30 minutes: https://shop.example.com/reset?token=${token.value}`,
    });
    this.audit.record("password-reset-requested", { userId: user.id });
  }
}
```

यहाँ हर प्रकार का एक double है, हाथ से लिखा ताकि अंतर दिखें:

```typescript
// doubles.ts
import assert from "node:assert/strict";
import type { AuditLog, Clock, EmailMessage, Mailer, ResetToken, TokenStore, User, UserDirectory } from "./password-reset.js";

// Dummy: fails loudly if the SUT touches it at all.
export function dummy<T extends object>(name: string): T {
  return new Proxy({} as T, {
    get(_target, property) {
      throw new Error(`Dummy ${name} was used (accessed "${String(property)}")`);
    },
  });
}

// Stubs: canned answers that control the SUT's indirect inputs.
export const stubDirectory = (...users: User[]): UserDirectory => ({
  findByEmail: async (email) => users.find((u) => u.email === email),
});
export const fixedClock = (iso: string): Clock => ({ now: () => new Date(iso) });

// Spy: records what the SUT sent, for assertions afterward.
export class SpyMailer implements Mailer {
  readonly sent: EmailMessage[] = [];
  async send(message: EmailMessage): Promise<void> {
    this.sent.push(message);
  }
}

// Mock: knows what it expects and verifies itself.
type AuditCall = { event: string; details: Record<string, string> };

export class MockAuditLog implements AuditLog {
  private readonly expected: AuditCall[] = [];
  private readonly actual: AuditCall[] = [];
  expect(event: string, details: Record<string, string>): this {
    this.expected.push({ event, details });
    return this;
  }
  record(event: string, details: Record<string, string>): void {
    this.actual.push({ event, details });
  }
  verify(): void {
    assert.deepEqual(this.actual, this.expected, "audit log calls did not match expectations");
  }
}

// Fake: a real, working implementation that is simply in memory.
export class InMemoryTokenStore implements TokenStore {
  private readonly tokens = new Map<string, ResetToken>();
  async save(token: ResetToken): Promise<void> {
    this.tokens.set(token.value, token);
  }
  async find(value: string): Promise<ResetToken | undefined> {
    return this.tokens.get(value);
  }
}
```

और उन्हें उपयोग करने वाले tests। हर test हर double की भूमिका को उसके type से नाम देता है:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { PasswordResetService, type User } from "./password-reset.js";
import { dummy, fixedClock, InMemoryTokenStore, MockAuditLog, SpyMailer, stubDirectory } from "./doubles.js";

const alice: User = { id: "usr_1", email: "alice@example.com" };

test("a reset request stores a token that expires in 30 minutes", async () => {
  const tokens = new InMemoryTokenStore();
  const service = new PasswordResetService(
    stubDirectory(alice), tokens, new SpyMailer(), { record: () => {} },
    fixedClock("2026-05-04T12:00:00Z"), () => "tok_abc",
  );

  await service.requestReset("Alice@Example.com ");

  const stored = await tokens.find("tok_abc");
  assert.equal(stored?.userId, "usr_1");
  assert.deepEqual(stored?.expiresAt, new Date("2026-05-04T12:30:00Z"));
});

test("a reset request emails the link to the user", async () => {
  const mailer = new SpyMailer();
  const service = new PasswordResetService(
    stubDirectory(alice), new InMemoryTokenStore(), mailer, { record: () => {} },
    fixedClock("2026-05-04T12:00:00Z"), () => "tok_abc",
  );

  await service.requestReset("alice@example.com");

  assert.equal(mailer.sent.length, 1);
  assert.equal(mailer.sent[0]?.to, "alice@example.com");
  assert.match(mailer.sent[0]?.body ?? "", /token=tok_abc/);
});

test("a reset request is audited", async () => {
  const audit = new MockAuditLog().expect("password-reset-requested", { userId: "usr_1" });
  const service = new PasswordResetService(
    stubDirectory(alice), new InMemoryTokenStore(), new SpyMailer(), audit, fixedClock("2026-05-04T12:00:00Z"),
  );

  await service.requestReset("alice@example.com");

  audit.verify();
});

test("an unknown email does nothing at all", async () => {
  const service = new PasswordResetService(
    stubDirectory(), dummy<TokenStore>("tokens"), dummy<Mailer>("mailer"),
    dummy<AuditLog>("audit"), dummy<Clock>("clock"),
  );

  await service.requestReset("mallory@example.com");
});
```

अंतिम test में कोई assertion नहीं है और किसी की ज़रूरत नहीं: अगर directory lookup के अलावा कुछ भी होता है तो dummies throw करते हैं, इसलिए “कुछ नहीं करता” निर्माण से जाँचा जाता है। पहले दो tests में inline `{ record: () => {} }` audit logs सबसे सरल संभव stub हैं, एक no-op; उन tests को auditing की परवाह नहीं।

## कब उपयोग करें

- वास्तविक सहयोगी धीमा, अनियतात्मक (घड़ी, यादृच्छिक संख्याएँ, network), या महँगा (भुगतान वाली APIs, email, SMS) है।
- आपको वे इनपुट चाहिए जो वास्तविक सहयोगी शायद ही कभी उत्पन्न करता है: त्रुटियाँ, timeouts, ख़ाली परिणाम, असामान्य डेटा।
- परीक्षण के तहत व्यवहार एक सहयोगी के साथ एक अंतःक्रिया है, जैसे एक संदेश भेजना, और इसे देखने का कोई दूसरा तरीक़ा नहीं।
- वास्तविक सहयोगी अभी मौजूद नहीं है, या दूसरी टीम का है, और आप इसके interface के विरुद्ध विकास करना चाहते हैं।
- आप ऐसे unit tests चाहते हैं जो मिलीसेकंड में और किसी भी वातावरण में चलें, एक [टेस्ट पिरामिड](../टेस्ट-पिरामिड/) के आधार के रूप में।

## कब उपयोग न करें

- वास्तविक सहयोगी एक तेज़, नियतात्मक value object या शुद्ध फ़ंक्शन है। इसे उपयोग करें; एक double कोड जोड़ता है और केवल कम विश्वसनीय हो सकता है।
- आप स्वयं integration परख रहे हैं, जैसे SQL queries या HTTP serialization। doubles उस कोड में bugs नहीं खोज सकते जिसे वे बदलते हैं; वास्तविक infrastructure, एक container, या [सर्विस वर्चुअलाइज़ेशन](../सर्विस-वर्चुअलाइज़ेशन/) उपयोग करें।
- उन types को सूक्ष्म स्तर पर double करना जिनके आप स्वामी नहीं (एक डेटाबेस driver, एक cloud SDK)। उन्हें अपने interface में लपेटें और उसे double करें, या सीमा पर एक fake उपयोग करें।
- जब एक test में लगभग हर सहयोगी एक double है और test आंतरिक कॉलों पर assert करता है। test अब कार्यान्वयन का आकार जाँचता है और हर refactor पर टूटेगा; [नाज़ुक टेस्ट](../नाज़ुक-टेस्ट/) देखें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| तेज़, नियतात्मक, वातावरण-स्वतंत्र tests | doubles वास्तविक व्यवहार से भटक सकते हैं, इसलिए tests पास होते हैं और production विफल होता है |
| विफलताओं सहित अप्रत्यक्ष इनपुट पर सटीक नियंत्रण | लिखने और अनुरक्षित करने के लिए अतिरिक्त कोड (या library configuration) |
| अप्रत्यक्ष outputs देखने योग्य बन जाते हैं | अंतःक्रिया-भारी doubles tests को कार्यान्वयन विवरणों से जोड़ते हैं |
| निर्भरताओं के मौजूद होने से पहले विकास आगे बढ़ सकता है | अत्यधिक उपयोग उन integration bugs को छिपाता है जो केवल वास्तविक सहयोगी प्रकट करते हैं |
| डिज़ाइन को स्पष्ट निर्भरताओं और संकीर्ण interfaces की ओर धकेलता है | doubles से भरे tests पढ़ने में कठिन हो सकते हैं |

केंद्रीय तनाव अलगाव और विश्वसनीयता के बीच है। आप जितना अधिक बदलते हैं, test उतना तेज़ और केंद्रित होता है, और यह आपको सिस्टम के वास्तव में चलने के बारे में उतना कम बताता है। doubles को उसके लिए उपयोग करें जो वास्तव में अटपटा है (समय, यादृच्छिकता, network, दुष्प्रभाव), बाक़ी सब के लिए वास्तविक objects को प्राथमिकता दें, और doubles को integration या contract tests के एक छोटे समूह से समर्थन दें जो जाँचते हैं कि वास्तविक सहयोगी वैसा व्यवहार करते हैं जैसा doubles मानते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **doubles को भूमिका द्वारा नाम दें।** `stubDirectory`, `SpyMailer`, और `InMemoryTokenStore` पाठक को बताते हैं कि हर एक किसलिए है। `mockMailer` नाम का एक variable जो वास्तव में एक spy है भ्रमित करता है।
- **जब हो सके अंतःक्रिया पर state को प्राथमिकता दें।** एक fake token store जिससे आप पूछ सकते हैं आमतौर पर एक mock से बेहतर test है जो सटीक arguments के साथ `save` बुलाए जाने की अपेक्षा करता है। mocks को उन outputs के लिए आरक्षित रखें जिनके निरीक्षण के लिए कोई state नहीं।
- **queries को stub करें, commands को सत्यापित करें।** [कमांड-क्वेरी पृथक्करण](../कमांड-क्वेरी-पृथक्करण/) का अनुसरण करते हुए, डेटा लौटाने वाले methods को stub करें और इस पर assert न करें कि वे कितनी बार बुलाए गए; दुष्प्रभाव पैदा करने वाले methods पर spy या mock करें।
- **केवल उन प्रकारों को double करें जिनके आप स्वामी हैं।** फ़्रीमैन और प्राइस की पुस्तक *Growing Object-Oriented Software, Guided by Tests* में दी गई सलाह यह है: बाहरी (third-party) APIs के सामने अपना एक adapter इंटरफ़ेस रखें और उसी को double करें।
- **doubles को ईमानदार रखें।** fake और वास्तविक कार्यान्वयन के विरुद्ध वही contract test suite चलाएँ, या दूरस्थ सर्विसों के लिए [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/) उपयोग करें।
- **हाथ से लिखा या library से बना।** हाथ से लिखे doubles स्पष्ट और type-जाँचे हैं; libraries (Jest और Vitest का `fn`, Sinon, Mockito, Moq, NSubstitute) टाइपिंग बचाती हैं जब doubles अनेक हों। कोई भी काम करता है; शब्दावली वही है।
- **समय और यादृच्छिकता inject करें।** clock और ID-generator parameters, जैसा उदाहरण में है, लगभग बिना लागत के flakiness के सबसे आम स्रोत हटाते हैं।

## ज्ञात उपयोग

- जेरार्ड मेसारोस ने *xUnit Test Patterns* (2007) में शब्द और पाँच-तरफ़ा वर्गीकरण प्रस्तुत किया; Martin Fowler की bliki प्रविष्टि “TestDouble” ने इसे लोकप्रिय बनाया।
- जेस्ट और Vitest spies और stubs के लिए `fn` और `spyOn` देते हैं, और पूरे modules बदलने के लिए module mocking।
- साइनन.जेएस अपनी संरचनाओं को `spy`, `stub`, `mock`, और `fake` नाम देता है, इस शब्दावली का बारीकी से अनुसरण करते हुए।
- मॉकिटो (Java), Moq और NSubstitute (.NET), और `unittest.mock` (Python) व्यापक रूप से उपयोग की जाने वाली double-बनाने वाली libraries हैं।
- इन-मेमोरी fakes कई frameworks के साथ आते हैं, उदाहरण के लिए test utilities में in-memory डेटाबेस providers और नक़ली file systems।

## संबंधित पैटर्न

- [डमी ऑब्जेक्ट](../डमी-ऑब्जेक्ट/): एक double जो एक parameter भरता है और कभी उपयोग नहीं होता।
- [टेस्ट स्टब](../टेस्ट-स्टब/): एक double जो SUT को तैयार अप्रत्यक्ष इनपुट खिलाता है।
- [टेस्ट स्पाई](../टेस्ट-स्पाई/): एक double जो बाद के assertions के लिए अप्रत्यक्ष outputs दर्ज करता है।
- [मॉक ऑब्जेक्ट](../मॉक-ऑब्जेक्ट/): अपेक्षाओं से पहले से भरा एक double जो अपनी कॉलें सत्यापित करता है।
- [फ़ेक ऑब्जेक्ट](../फ़ेक-ऑब्जेक्ट/): एक काम करने वाले, हल्के कार्यान्वयन वाला एक double।
- [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/): एक test को SUT में एक double पास करने देने का सामान्य तरीक़ा।
- [सीम](../सीम/): एक जगह जहाँ वहाँ के कोड को संपादित किए बिना व्यवहार बदला जा सकता है, जिसमें doubles जुड़ते हैं।
- [सर्विस वर्चुअलाइज़ेशन](../सर्विस-वर्चुअलाइज़ेशन/): network स्तर पर doubles, पूरी दूरस्थ सर्विसों का स्थान लेते हुए।

## संदर्भ और आगे पढ़ने के लिए

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007। “Test Double” देखें। <http://xunitpatterns.com/Test%20Double.html>
- Martin Fowler, “TestDouble”, martinfowler.com, 2006। <https://martinfowler.com/bliki/TestDouble.html>
- Martin Fowler, “Mocks Aren't Stubs”, martinfowler.com। <https://martinfowler.com/articles/mocksArentStubs.html>
- Steve Freeman और Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009। <http://www.growing-object-oriented-software.com/>
- Vladimir Khorikov, *Unit Testing Principles, Practices, and Patterns*, Manning, 2020। <https://www.manning.com/books/unit-testing>
- Michael Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004।
- Jest दस्तावेज़ीकरण, “Mock Functions”। <https://jestjs.io/docs/mock-functions>
- Wikipedia, “Test double”। <https://en.wikipedia.org/wiki/Test_double>
