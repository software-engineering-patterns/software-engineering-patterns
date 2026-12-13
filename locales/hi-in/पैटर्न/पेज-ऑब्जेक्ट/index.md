---
title: पेज ऑब्जेक्ट
slug: पेज-ऑब्जेक्ट
category: testing
kind: pattern
summary: एक पृष्ठ या महत्वपूर्ण UI घटक को एक application-विशिष्ट API वाले object में लपेटें, ताकि tests यह वर्णन करें कि एक उपयोगकर्ता क्या करता और देखता है बजाय यह कि elements कैसे खोजें।
aliases:
  - पेज ऑब्जेक्ट
  - पृष्ठ ऑब्जेक्ट
  - पेज ऑब्जेक्ट मॉडल
  - पीओएम
  - विंडो ड्राइवर
  - Page Object
  - Page Object Model
  - POM
  - Window Driver
tags:
  - ui-testing
  - end-to-end-testing
  - test-automation
  - encapsulation
related:
  - स्क्रीनप्ले-पैटर्न
  - फ़साड
  - नाज़ुक-टेस्ट
  - फ़्लेकी-टेस्ट
  - टेस्ट-पिरामिड
  - कस्टम-असर्शन
  - टेस्ट-डेटा-बिल्डर
  - कंपोज़िट
---
# पेज ऑब्जेक्ट

## सारांश

एक Page Object एक class है जो परीक्षण के तहत एक उपयोगकर्ता interface में एक पृष्ठ, या एक पृष्ठ के एक महत्वपूर्ण टुकड़े, का प्रतिनिधित्व करती है। यह उजागर करती है कि एक उपयोगकर्ता वहाँ क्या कर और देख सकता है (`applyCoupon("SPRING10")`, `total`, `proceedToCheckout()`) और ऐसा करने के लिए आवश्यक selectors, waits, और widget यांत्रिकी छिपाती है। tests [Document Object Model](https://en.wikipedia.org/wiki/Document_Object_Model) के बजाय page objects से बात करते हैं, इसलिए एक markup बदलाव पृष्ठ को छूने वाले हर test के बजाय एक class में ठीक होता है।

## अन्य नाम

पेज ऑब्जेक्ट मॉडल (Page Object Model, POM)। Martin Fowler नोट करते हैं कि यह विचार अपने web-केंद्रित नाम से पुराना है; उन्होंने पहले desktop applications के लिए इसे एक Window Driver के रूप में वर्णित किया था। web testing दुनिया में यह नाम Selenium परियोजना के ज़रिए फैला, जिसके दस्तावेज़ीकरण ने कई वर्षों से पैटर्न की सिफ़ारिश की है।

## उद्देश्य

UI tests को उपयोगकर्ता interface पर एक स्थिर, इरादा-प्रकट करने वाला API दें, ताकि tests उपयोगकर्ता व्यवहार व्यक्त करें और interface की संरचना में बदलावों से बचें।

## समस्या

एक टीम एक online store के checkout के लिए end-to-end tests अनुरक्षित करती है। पहले tests browser automation API के विरुद्ध सीधे record या लिखे गए:

```typescript
await page.click("#cart > div.summary > form > input.coupon");
await page.fill("#cart > div.summary > form > input.coupon", "SPRING10");
await page.click("#cart > div.summary > form > button:nth-child(3)");
await expect(page.locator("div.summary span.total-amount")).toHaveText("$45.00");
```

साठ tests ऐसे दिखते हैं। फिर design एक नया cart layout भेजता है: सारांश एक sidebar घटक में चला जाता है और coupon field को एक नया wrapper मिलता है। चालीस tests विफल होते हैं, किसी वास्तविक दोष के कारण नहीं। उन्हें ठीक करने का मतलब चालीस files में वही selectors खोजना है, और उन्हें ठीक करने वाला हर व्यक्ति थोड़े अलग प्रतिस्थापन चुनता है।

पठनीयता भी प्रभावित होती है। एक विफल test की समीक्षा करने वाला product manager नहीं बता सकता कि यह क्या करने की कोशिश कर रहा था। न ही, कुछ महीनों बाद, इसका लेखक। coupon अनुरोध के लिए waits और retries असंगत रूप से copy-paste हैं, इसलिए कुछ tests धीमी CI machines पर flaky हैं और दूसरे नहीं। हर test पृष्ठ के बारे में ज्ञान फिर से encode करता है जो ठीक एक जगह मौजूद होना चाहिए।

यह अपने UI रूप में [नाज़ुक टेस्ट](../नाज़ुक-टेस्ट/) समस्या है: tests जो interface बदलने पर टूटते हैं, भले ही व्यवहार नहीं बदला।

## संदर्भ और प्रभावी कारक

- **UI संरचना व्यवहार से अधिक बार बदलती है।** layouts, CSS classes, और घटक libraries design कारणों से बदलती हैं; “एक coupon लागू करें” वर्षों तक वही रहता है।
- **UI tests महँगे हैं।** वे धीमे और debug करने में कठिन हैं, इसलिए हर एक को अपनी क़ीमत कमानी और अनुरक्षण में सस्ता होना चाहिए। [टेस्ट पिरामिड](../टेस्ट-पिरामिड/) इसी कारण उन्हें कम रखता है।
- **asynchrony हर जगह है।** elements देर से दिखते हैं, अनुरोध चलते समय buttons अक्षम होते हैं, और लापरवाह प्रतीक्षा tests को एक [फ़्लेकी टेस्ट](../फ़्लेकी-टेस्ट/) कारख़ाना बनाती है।
- **tests को उपयोगकर्ता इरादे की तरह पढ़ना चाहिए।** product जानने वाले किसी को CSS जाने बिना एक test का अनुसरण करने में सक्षम होना चाहिए।
- **encapsulation बहुत आगे जा सकता है।** एक page object जो परिणामों पर assert करता है या महत्वपूर्ण चरण छिपाता है tests को अपारदर्शी बनाता है।
- **आधुनिक apps में पृष्ठ सही इकाई नहीं हैं।** single-page applications घटकों के संयोजन हैं; प्रति URL एक class अक्सर एक [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/) बन जाती है।

## समाधान

हर पृष्ठ, या एक पृष्ठ पर हर महत्वपूर्ण घटक, के लिए एक class लिखें जो:

1. **automation driver प्राप्त करती है** (एक Playwright `Page`, एक WebDriver instance) और एक root element जब यह एक घटक का प्रतिनिधित्व करती है।
2. **locators की स्वामी है।** UI के उस हिस्से का हर selector यहाँ रहता है, आदर्श रूप से roles और labels जैसे उपयोगकर्ता-सामने attributes पर, या समर्पित test IDs पर आधारित।
3. **उपयोगकर्ता-स्तरीय operations उजागर करती है** जैसे `applyCoupon(code)`, उसके नाम पर जो एक उपयोगकर्ता करता है, उपयोग किए widgets के नाम पर नहीं।
4. **देखने योग्य state उपयोगकर्ता शब्दों में उजागर करती है**: एक योग, line items की एक सूची, एक त्रुटि संदेश।
5. **अगला page object लौटाती है** जब एक action navigate करता है, ताकि test एक यात्रा की तरह पढ़े: `await cart.proceedToCheckout()` एक `CheckoutPage` लौटाता है।

Fowler का अंगूठे का नियम है कि एक page object को एक test को वह सब करने और देखने देना चाहिए जो एक मनुष्य कर सकता है, एक ऐसे interface के ज़रिए जो widgetry को छिपाता है। Selenium दस्तावेज़ीकरण एक व्यापक रूप से अपनाया दिशानिर्देश जोड़ता है: page objects को स्वयं assertions नहीं करने चाहिए; वे जानकारी देते हैं और सत्यापन test पर छोड़ते हैं। यह हर test की अपेक्षाओं को test में दृश्यमान रखता है।

प्रतिभागी हैं:

- **Test**: page objects का उपयोग करके एक परिदृश्य का वर्णन करता है और assertions करता है।
- **Page objects**: प्रति पृष्ठ या प्रमुख घटक एक, operations और state उजागर करते हुए।
- **Component objects**: फिर से उपयोग योग्य टुकड़ों (header, product card, पता form) के लिए page objects, एक [कंपोज़िट](../कंपोज़िट/)-जैसी संरचना में बड़े page objects में संयोजित।
- **Driver**: browser automation library, केवल page objects के अंदर उपयोग।

एक Page Object UI पर एक [फ़साड](../फ़साड/) है, tests के लिए विशेषीकृत। यह [स्क्रीनप्ले पैटर्न](../स्क्रीनप्ले-पैटर्न/) से भिन्न है, जो पृष्ठों के बजाय actor और उनके tasks को मॉडल करता है। Screenplay इस अवलोकन से विकसित हुआ कि बड़े page objects एकल-ज़िम्मेदारी सिद्धांत का उल्लंघन करते हैं; कई टीमें Screenplay interactions के नीचे सबसे निचली परत के रूप में page-object-जैसी classes उपयोग करती हैं।

## संरचना

```mermaid
classDiagram
    class CheckoutTest
    class CartPage {
        +open() CartPage
        +line(sku) CartLine
        +applyCoupon(code)
        +total Locator
        +proceedToCheckout() CheckoutPage
    }
    class CartLine {
        +setQuantity(n)
        +remove()
        +subtotal Locator
    }
    class CheckoutPage {
        +address AddressForm
        +placeOrder() ConfirmationPage
    }
    class AddressForm {
        +fill(address)
    }
    class ConfirmationPage {
        +orderNumber Locator
    }
    class Driver
    CheckoutTest --> CartPage
    CartPage *-- CartLine
    CartPage ..> CheckoutPage : navigates to
    CheckoutPage *-- AddressForm
    CheckoutPage ..> ConfirmationPage : navigates to
    CartPage --> Driver
    CheckoutPage --> Driver
```

test केवल page objects को जानता है। page objects दोहराए टुकड़ों के लिए component objects रखते हैं और actions के navigate करने पर नए page objects लौटाते हैं। केवल page और component objects driver को छूते हैं। जब cart का markup बदलता है, तो `CartPage` और `CartLine` बदलते हैं और tests नहीं।

## उदाहरण

यह उदाहरण Playwright Test उपयोग करता है, क्योंकि पैटर्न एक browser automation library को लपेटने के लिए मौजूद है। केवल-पढ़ने वाली state Playwright `Locator` objects के रूप में उजागर है ताकि tests Playwright के auto-retrying assertions उपयोग कर सकें, जो हाथ से लिखे waits से बचाता है।

```typescript
// e2e/pages/cart-page.ts
import type { Locator, Page } from "@playwright/test";
import { CheckoutPage } from "./checkout-page";

export class CartLine {
  constructor(private readonly root: Locator) {}

  get subtotal(): Locator {
    return this.root.getByTestId("line-subtotal");
  }

  async setQuantity(quantity: number): Promise<void> {
    await this.root.getByLabel("Quantity").fill(String(quantity));
    await this.root.getByLabel("Quantity").press("Enter");
  }

  async remove(): Promise<void> {
    await this.root.getByRole("button", { name: "Remove" }).click();
  }
}

export class CartPage {
  constructor(private readonly page: Page) {}

  async open(): Promise<this> {
    await this.page.goto("/cart");
    return this;
  }

  line(sku: string): CartLine {
    return new CartLine(this.page.getByTestId(`cart-line-${sku}`));
  }

  get total(): Locator {
    return this.page.getByTestId("cart-total");
  }

  get couponError(): Locator {
    return this.page.getByRole("alert").filter({ hasText: /coupon/i });
  }

  async applyCoupon(code: string): Promise<void> {
    await this.page.getByLabel("Coupon code").fill(code);
    const applied = this.page.waitForResponse((r) => r.url().includes("/api/cart/coupon"));
    await this.page.getByRole("button", { name: "Apply coupon" }).click();
    await applied; // the page is stable once the cart has been recalculated
  }

  async proceedToCheckout(): Promise<CheckoutPage> {
    await this.page.getByRole("link", { name: "Checkout" }).click();
    await this.page.waitForURL("**/checkout");
    return new CheckoutPage(this.page);
  }
}
```

```typescript
// e2e/pages/checkout-page.ts
import type { Locator, Page } from "@playwright/test";

export interface ShippingAddress {
  fullName: string;
  street: string;
  city: string;
  postalCode: string;
}

class AddressForm {
  constructor(private readonly root: Locator) {}

  async fill(address: ShippingAddress): Promise<void> {
    await this.root.getByLabel("Full name").fill(address.fullName);
    await this.root.getByLabel("Street").fill(address.street);
    await this.root.getByLabel("City").fill(address.city);
    await this.root.getByLabel("Postal code").fill(address.postalCode);
  }
}

export class ConfirmationPage {
  constructor(private readonly page: Page) {}
  get orderNumber(): Locator {
    return this.page.getByTestId("order-number");
  }
}

export class CheckoutPage {
  readonly address: AddressForm;

  constructor(private readonly page: Page) {
    this.address = new AddressForm(page.getByRole("group", { name: "Shipping address" }));
  }

  async placeOrder(): Promise<ConfirmationPage> {
    await this.page.getByRole("button", { name: "Place order" }).click();
    await this.page.waitForURL("**/orders/*/confirmation");
    return new ConfirmationPage(this.page);
  }
}
```

tests अब उपयोगकर्ता यात्राओं की तरह पढ़ते हैं, और हर assertion test में है। एक API कॉल के ज़रिए cart को seed करना browser को उस हिस्से के लिए रखता है जो वास्तव में परीक्षण के तहत है।

```typescript
// e2e/checkout.spec.ts
import { expect, test } from "@playwright/test";
import { CartPage } from "./pages/cart-page";

test.beforeEach(async ({ request }) => {
  // Arrange through the API; only the behavior under test goes through the UI.
  await request.post("/api/test/cart", { data: { items: [{ sku: "MUG-01", quantity: 2 }] } });
});

test("a valid coupon reduces the total", async ({ page }) => {
  const cart = await new CartPage(page).open();

  await cart.applyCoupon("SPRING10");

  await expect(cart.total).toHaveText("$27.00");
});

test("an expired coupon shows an error and keeps the total", async ({ page }) => {
  const cart = await new CartPage(page).open();

  await cart.applyCoupon("WINTER2020");

  await expect(cart.couponError).toContainText("expired");
  await expect(cart.total).toHaveText("$30.00");
});

test("a customer can place an order", async ({ page }) => {
  const cart = await new CartPage(page).open();
  await cart.line("MUG-01").setQuantity(3);
  await expect(cart.line("MUG-01").subtotal).toHaveText("$45.00");

  const checkout = await cart.proceedToCheckout();
  await checkout.address.fill({
    fullName: "Pat Doe", street: "1 Main St", city: "Springfield", postalCode: "12345",
  });
  const confirmation = await checkout.placeOrder();

  await expect(confirmation.orderNumber).toHaveText(/^ORD-\d{6}$/);
});
```

जब cart एक sidebar में जाता है, तो केवल `CartPage` बदलता है। जब coupon endpoint अपना URL बदलता है, तो एक `waitForResponse` बदलता है। tests जैसे हैं वैसे रहते हैं।

## कब उपयोग करें

- आप UI tests (browser, mobile, या desktop) लिखते हैं जो कई tests से उन्हीं screens के साथ अंतःक्रिया करते हैं।
- UI design कारणों से नियमित रूप से बदलता है और tests वास्तविक दोषों के बिना टूटते रहते हैं।
- tests में दोहराए selectors और waits हैं जिन्हें लोग files के बीच copy करते हैं।
- आप ऐसा test कोड चाहते हैं जो markup के बजाय product जानने वाले लोगों द्वारा पठनीय हो।
- आप UI helpers का एक साझा समूह बना रहे हैं जिसे कई टीमों के tests उपयोग करेंगे।

## कब उपयोग न करें

- आपके पास केवल कुछ UI smoke tests हैं जो शायद ही कभी बदलते हैं; सीधी, पठनीय locator कॉलें ठीक हैं।
- व्यवहार को UI के नीचे परखा जा सकता है। UI अमूर्तताओं में निवेश करने के बजाय test को [टेस्ट पिरामिड](../टेस्ट-पिरामिड/) में नीचे धकेलें।
- आपका suite कई पृष्ठों के पार लंबे, बहु-भूमिका workflows में बढ़ गया है, और page objects god classes में फूल गए हैं; [स्क्रीनप्ले पैटर्न](../स्क्रीनप्ले-पैटर्न/) पर विचार करें।
- घटक-स्तरीय tests (उदाहरण के लिए Testing Library के साथ) पहले से एक अकेले घटक के अंदर role और label द्वारा पूछते हैं; एक घटक पर एक page object कम जोड़ता है।
- आप page object का उपयोग assertions और setup को इस हद तक छिपाने के लिए करेंगे कि tests अब नहीं दिखाते कि वे क्या जाँचते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| UI बदलाव एक class में ठीक होते हैं | डिज़ाइन, समीक्षा, और अनुरक्षण करने के लिए कोड की एक और परत |
| tests उपयोगकर्ता इरादे की तरह पढ़ते हैं | जटिल पृष्ठों पर page objects god classes में बढ़ते हैं |
| प्रतीक्षा और synchronization तर्क केंद्रीकृत है | navigation-लौटाने वाले methods conditional प्रवाहों के साथ अटपटे हो सकते हैं |
| tests और टीमों के पार पुनः उपयोग को प्रोत्साहित करता है | सब कुछ UI के ज़रिए करने को प्रोत्साहित करता है, setup भी |
| क्रमिक रूप से अपनाना आसान | विरासत-भारी पृष्ठ पदानुक्रम कठोर हो जाते हैं |

केंद्रीय तनाव एक व्यापक, सुविधाजनक API और एक केंद्रित, अनुरक्षणीय API के बीच है। टीमें उस पृष्ठ के page object में हर वह helper जोड़ने की प्रवृत्ति रखती हैं जिसकी किसी को ज़रूरत है, और एक वर्ष बाद `CheckoutPage` के 80 methods हैं, उनमें से कुछ पूरे workflows करते हैं। पृष्ठों के बजाय घटकों को मॉडल करके, methods को अकेले उपयोगकर्ता actions के स्तर पर रखकर, और बहु-चरण workflows को test में या एक उच्च परत (Screenplay शब्दों में, एक task) में ले जाकर इसका विरोध करें। एक page object इतना छोटा होना चाहिए कि आप इसे एक बैठक में पढ़ सकें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **उपयोगकर्ता-सामने locators को प्राथमिकता दें।** roles, labels, और दृश्यमान पाठ CSS paths से बेहतर markup बदलावों से बचते हैं और पहुँच-योग्यता को भी थोड़ा जाँचते हैं। जहाँ कोई स्थिर उपयोगकर्ता-सामने handle मौजूद नहीं वहाँ test IDs उपयोग करें।
- **assertions को tests में रखें।** state उजागर करें, निर्णय नहीं। `isCouponApplied()` जैसा एक method एक query के रूप में स्वीकार्य है, लेकिन `verifyCouponApplied()` जो throw करता है अपेक्षा को छिपाता है।
- **locators या मान जान-बूझकर लौटाएँ।** एक `Locator` लौटाना tests को auto-waiting assertions उपयोग करने देता है; एक पहले से पढ़ी string लौटाना पृष्ठ का एक ऐसे क्षण पर snapshot लेता है जो बहुत जल्दी हो सकता है।
- **घटकों को मॉडल करें।** Fowler बताते हैं कि page objects को आमतौर पर पूरे पृष्ठ के बजाय एक पृष्ठ पर महत्वपूर्ण elements का प्रतिनिधित्व करना चाहिए। एक `ProductCard` या `AddressForm` component object पृष्ठों के पार फिर से उपयोग होता है।
- **संयोजित करें, विरासत न लें।** कुछ helpers के साथ एक साझा `BasePage` ठीक है; पृष्ठों के गहरे विरासत वृक्ष नहीं।
- **UI के बाहर state सेट करें।** APIs या डेटाबेस के ज़रिए डेटा seed करें। UI केवल परीक्षण के तहत व्यवहार के लिए उपयोग करें; यह tests को तेज़ और कम flaky बनाता है।
- **प्रतीक्षा को page object में रखें।** अगर एक action एक अनुरोध ट्रिगर करता है, तो action को इसके स्थिर होने की प्रतीक्षा करनी चाहिए, ताकि हर test को मुफ़्त में सही synchronization मिले।
- **data builders के साथ जोड़ें।** एक [टेस्ट डेटा बिल्डर](../टेस्ट-डेटा-बिल्डर/) seeding के लिए उपयोग किए API payloads बना सकता है, और एक [कस्टम असर्शन](../कस्टम-असर्शन/) दोहराई UI जाँचों को लपेट सकता है।

## ज्ञात उपयोग

- सेलेनियम दस्तावेज़ीकरण Page Object Models को एक प्रोत्साहित अभ्यास के रूप में वर्णित करता है, और Selenium के Java bindings लंबे समय तक page objects आरंभ करने के लिए एक `PageFactory` helper के साथ आते थे।
- प्लेराइट के दस्तावेज़ीकरण में इसके `Page` और `Locator` types पर बनी एक page object models मार्गदर्शिका शामिल है।
- वेबड्राइवरआईओ का दस्तावेज़ीकरण और boilerplate परियोजनाएँ डिफ़ॉल्ट संरचना के रूप में page objects उपयोग करती हैं।
- एपियम के साथ mobile testing आमतौर पर “screen objects” नाम के तहत उसी पैटर्न का अनुसरण करती है।
- सेरेनिटी बीडीडी page objects का समर्थन करता है और बड़े suites के लिए एक विकल्प के रूप में Screenplay Pattern भी देता है।

## संबंधित पैटर्न

- [स्क्रीनप्ले पैटर्न](../स्क्रीनप्ले-पैटर्न/): पृष्ठों के बजाय actors, tasks, और questions को मॉडल करता है; बड़े suites के लिए एक विकास।
- [फ़साड](../फ़साड/): वह संरचनात्मक पैटर्न जिसे एक page object एक उपयोगकर्ता interface पर लागू करता है।
- [कंपोज़िट](../कंपोज़िट/): component objects page objects के अंदर वैसे ही नेस्ट होते हैं जैसे UI घटक नेस्ट होते हैं।
- [नाज़ुक टेस्ट](../नाज़ुक-टेस्ट/): वह anti-pattern जिसे page objects मुख्य रूप से संबोधित करते हैं।
- [फ़्लेकी टेस्ट](../फ़्लेकी-टेस्ट/): page objects में waits केंद्रीकृत करना flakiness का एक आम स्रोत हटाता है।
- [टेस्ट पिरामिड](../टेस्ट-पिरामिड/): UI tests, और इसलिए page objects, की संख्या को छोटा रखता है।
- [कस्टम असर्शन](../कस्टम-असर्शन/): page objects के अंदर के बजाय फिर से उपयोग योग्य UI जाँचों की जगह।
- [टेस्ट डेटा बिल्डर](../टेस्ट-डेटा-बिल्डर/): UI चरणों से पहले state seed करने के लिए उपयोग किया डेटा बनाता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, “PageObject”, martinfowler.com, 2013। <https://martinfowler.com/bliki/PageObject.html>
- Selenium दस्तावेज़ीकरण, “Page object models”। <https://www.selenium.dev/documentation/test_practices/encouraged/page_object_models/>
- Playwright दस्तावेज़ीकरण, “Page object models”। <https://playwright.dev/docs/pom>
- Andy Palmer, Antony Marcano, Jan Molak, और John Ferguson Smart, “Beyond Page Objects: Next Generation Test Automation with Serenity and the Screenplay Pattern”, InfoQ, 2016। <https://www.infoq.com/articles/Beyond-Page-Objects-Test-Automation-Serenity-Screenplay/>
- Ham Vocke, “The Practical Test Pyramid”, martinfowler.com, 2018। <https://martinfowler.com/articles/practical-test-pyramid.html>
- Testing Library दस्तावेज़ीकरण, “About Queries”, role और label द्वारा पूछने पर। <https://testing-library.com/docs/queries/about/>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007। Fragile Test और interface संवेदनशीलता के कारण। <http://xunitpatterns.com/>
- Wikipedia, “Selenium (software)”। <https://en.wikipedia.org/wiki/Selenium_(software)>
