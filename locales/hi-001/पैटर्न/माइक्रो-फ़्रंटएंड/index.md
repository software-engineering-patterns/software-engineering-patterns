---
title: माइक्रो-फ़्रंटएंड
slug: माइक्रो-फ़्रंटएंड
category: user-interface
kind: pattern
summary: एक web front end को स्वतंत्र रूप से बने और deploy किए applications में बाँटें, हर एक का शुरू से अंत तक एक टीम द्वारा स्वामित्व, और उन्हें browser में या server पर एक अनुभव में रचें।
aliases:
  - माइक्रो-फ़्रंटएंड
  - सूक्ष्म-अग्रभाग
  - माइक्रोफ़्रंटएंड्स
  - Micro-Frontends
  - Micro Frontends
  - Microfrontends
tags:
  - frontend-architecture
  - team-topology
  - independent-deployment
  - composition
related:
  - माइक्रोसर्विस-आर्किटेक्चर
  - बैकएंड्स-फ़ॉर-फ़्रंटएंड्स
  - ऐप-शेल
  - कॉनवे-का-नियम
  - स्ट्रीम-अलाइन्ड-टीम
  - स्ट्रैंगलर-फ़िग-एप्लिकेशन
  - मॉड्यूलर-मोनोलिथ
  - सर्वर-साइड-रेंडरिंग
---
# माइक्रो-फ़्रंटएंड

## सारांश

micro-frontends microservices के पीछे के विचार को उपयोगकर्ता interface पर लागू करते हैं। एक बड़े front-end codebase के बजाय जिसे हर टीम संपादित करती है, आप interface को व्यावसायिक रेखाओं के साथ छोटे applications में बाँटते हैं जो स्वतंत्र रूप से बनाए, परखे, और deploy किए जाते हैं, फिर उन्हें उसमें रचते हैं जिसे उपयोगकर्ता एक product के रूप में देखता है। हर टीम डेटाबेस से pixels तक product के एक टुकड़े की स्वामी है।

## अन्य नाम

माइक्रो फ़्रंटएंड्स (Micro Frontends), Microfrontends। कुछ टीमें एक विशिष्ट रूप का वर्णन करती हैं, जैसे “vertical slices” या “web components के ज़रिए frontend integration”, लेकिन वे उसी पैटर्न के भीतर कार्यान्वयन चुनाव हैं।

## उद्देश्य

कई स्वायत्त टीमों को अपने schedules पर, अपने तकनीकी निर्णयों के साथ, एक web product के हिस्से ship करने दें, बिना एक साझा front-end release train के बाधा बने।

## समस्या

पाँच product टीमों वाले एक online retailer की कल्पना करें: search, product detail, checkout, account, और recommendations। back end पर वे पहले से अलग सर्विसें चलाते हैं। front end पर वे एक repository, एक build, एक निर्भरता tree, और एक deployment pipeline के साथ एक [single-page application](https://en.wikipedia.org/wiki/Single-page_application) साझा करते हैं।

हर release को अब पूरे front end के हरे होने की ज़रूरत है। checkout टीम एक भुगतान form का सुधार तब तक ship नहीं कर सकती जब तक search टीम एक आधा-merged refactor पूरा न करे। UI framework को upgrade करने के लिए सभी पाँच टीमों में एक समन्वित प्रयास चाहिए। bundle हर तिमाही बढ़ता है क्योंकि कोई पूरे के लिए ज़िम्मेदार महसूस नहीं करता। `components/` और `utils/` जैसे साझा folders का स्वामित्व धुँधला है, इसलिए हर कोई उन्हें संपादित करता है और कोई कुछ भी हटाने की हिम्मत नहीं करता।

back-end विभाजन ने टीमों को स्वायत्तता दी, और front end ने इसे चुपचाप वापस ले लिया। आपके पास उल्टा एक [डिस्ट्रिब्यूटेड मोनोलिथ](../डिस्ट्रिब्यूटेड-मोनोलिथ/) है: एक अकेले deploy करने योग्य interface के पीछे बैठी स्वतंत्र सर्विसें।

## संदर्भ और प्रभावी कारक

- **टीम स्वायत्तता बनाम product सुसंगतता।** टीमें स्वतंत्र रूप से चुनना, बनाना, और ship करना चाहती हैं। उपयोगकर्ता एक रूप, एक navigation, और एक login के साथ एक सुसंगत product चाहते हैं।
- **संगठनात्मक आकार software में रिसता है।** [Conway's law](https://en.wikipedia.org/wiki/Conway%27s_law) कहता है कि सिस्टम संचार संरचना को दर्पण करेगा। सबके स्वामित्व वाला एक अकेला front end किसी के स्वामित्व में नहीं रहने की प्रवृत्ति रखता है।
- **स्वतंत्र deployment की एक runtime लागत है।** हर अलग से बना bundle एक framework की अपनी प्रति, अपनी styles, और अपनी data fetching ले जा सकता है।
- **साझा चीज़ों को फिर भी साझा करना पड़ता है।** design tokens, प्रमाणीकरण, analytics, और routing हर टीम को काटते हैं।
- **integration build time पर, server पर, edge पर, या browser में हो सकता है।** हर बिंदु की अलग latency, caching, और युग्मन विशेषताएँ हैं।
- **migration शायद ही कभी नए सिरे से होता है।** अधिकांश टीमें एक मौजूदा monolith से बचने के लिए पैटर्न अपनाती हैं, इसलिए दृष्टिकोण को legacy कोड के साथ लंबे समय तक सह-अस्तित्व करना पड़ता है।

## समाधान

उपयोगकर्ता interface को व्यावसायिक क्षमता द्वारा विघटित करें, तकनीकी परत द्वारा नहीं। हर micro-frontend एक आत्मनिर्भर application है जो product का एक हिस्सा (एक पृष्ठ, एक पृष्ठ का एक क्षेत्र, या एक widget) render करता है और एक टीम के स्वामित्व में है, आदर्श रूप से वही टीम जो इसके पीछे की back-end सर्विसों की स्वामी है। एक पतला container, जिसे अक्सर shell या host कहा जाता है, उन्हें run time पर रचता है।

प्रतिभागी हैं:

- **Container (shell)।** पृष्ठ frame, शीर्ष-स्तरीय routing, प्रमाणीकरण, और यह निर्णय कि कौन सा micro-frontend कहाँ दिखता है, का स्वामी है। इसमें यथासंभव कम व्यावसायिक तर्क होना चाहिए।
- **Micro-frontends।** स्वतंत्र रूप से बने और deploy किए bundles, हर एक एक छोटा, स्थिर lifecycle अनुबंध उजागर करता है (आमतौर पर `mount` और `unmount`, या एक custom element)।
- **Manifest या registry।** micro-frontend नाम से इसके वर्तमान build के URL तक एक runtime lookup, ताकि एक टीम container को फिर से deploy किए बिना deploy कर सके।
- **संचार चैनल।** micro-frontends के बात करने का एक जान-बूझकर संकीर्ण तरीक़ा: URL बदलाव, DOM custom events, या एक छोटी publish-subscribe bus। साझा परिवर्तनशील state से बचा जाता है।
- **साझा design system।** tokens और घटकों की एक versioned library जो deployments को जोड़े बिना product को एक सुसंगत रूप देती है।

martinfowler.com पर Cam Jackson के लेख से महत्वपूर्ण नियम यह है कि टीमें run time पर स्पष्ट अनुबंधों के ज़रिए एकीकृत होती हैं, build time पर एक-दूसरे का source कोड import करके नहीं। npm packages के ज़रिए build-time integration आपको मॉड्यूलर कोड देता है लेकिन lockstep release वापस लाता है।

## संरचना

```mermaid
flowchart TB
    Browser[Browser] --> Shell[Container shell]
    Shell --> Manifest[(Manifest: name to bundle URL)]
    Shell -->|"/search"| Search[Search micro-frontend]
    Shell -->|"/product/:id"| Product[Product micro-frontend]
    Shell -->|"/checkout"| Checkout[Checkout micro-frontend]
    Search --> SearchAPI[Search service]
    Product --> CatalogAPI[Catalog service]
    Checkout --> OrdersAPI[Orders service]
    Search -. custom events .-> Shell
    Checkout -. custom events .-> Shell
```

browser shell लोड करता है, जो हर micro-frontend के लिए वर्तमान bundle URL सूचीबद्ध करने वाला एक manifest fetch करता है। navigation पर, shell तय करता है कि कौन सा micro-frontend route का स्वामी है, ज़रूरत पड़ने पर इसका bundle लोड करता है, और एक DOM element और एक छोटे context object के साथ इसका `mount` फ़ंक्शन बुलाता है। हर micro-frontend अपने back end से बात करता है, अक्सर एक [बैकएंड्स फ़ॉर फ़्रंटएंड्स](../बैकएंड्स-फ़ॉर-फ़्रंटएंड्स/) परत के ज़रिए, और cross-cutting तथ्यों (जैसे “cart में एक item जोड़ा गया”) की घोषणा custom events के ज़रिए करता है जिन्हें shell या दूसरे micro-frontends सुन सकते हैं।

## उदाहरण

अनुबंध सबसे महत्वपूर्ण artifact है, इसलिए वहाँ से शुरू करें। हर micro-frontend का entry module एक `mount` फ़ंक्शन export करता है जो एक `unmount` फ़ंक्शन लौटाता है।

```typescript
// contract.ts, published as a tiny versioned package shared by all teams
export interface MountContext {
  basePath: string;                 // the route prefix this app owns
  locale: string;
  getAccessToken: () => Promise<string>;
  navigate: (path: string) => void; // ask the shell to change routes
}

export type Unmount = () => void;

export interface MicroFrontendModule {
  mount(element: HTMLElement, context: MountContext): Unmount | Promise<Unmount>;
}

export interface CartItemAddedDetail {
  sku: string;
  quantity: number;
}

declare global {
  interface WindowEventMap {
    "cart:item-added": CustomEvent<CartItemAddedDetail>;
  }
}
```

shell startup पर एक manifest पढ़ता है, routes को micro-frontends पर map करता है, और native dynamic `import()` के साथ bundles लोड करता है, ताकि हर टीम shell को छुए बिना एक नया bundle deploy कर सके और manifest अद्यतन कर सके।

```typescript
// shell.ts
import type { MicroFrontendModule, MountContext, Unmount } from "@shop/mfe-contract";

interface ManifestEntry {
  name: string;
  routePrefix: string;
  entryUrl: string; // for example https://cdn.example.com/checkout/2024-06-12.3/entry.js
}

class MicroFrontendHost {
  private current?: { name: string; unmount: Unmount };
  private readonly cache = new Map<string, Promise<MicroFrontendModule>>();

  constructor(
    private readonly outlet: HTMLElement,
    private readonly manifest: ManifestEntry[],
    private readonly baseContext: Omit<MountContext, "basePath">,
  ) {}

  async show(pathname: string): Promise<void> {
    const entry = this.manifest
      .filter((e) => pathname.startsWith(e.routePrefix))
      .sort((a, b) => b.routePrefix.length - a.routePrefix.length)[0];

    if (!entry) {
      this.outlet.textContent = "Page not found";
      return;
    }
    if (this.current?.name === entry.name) return; // the app handles its own sub-routes

    this.current?.unmount();
    this.current = undefined;
    this.outlet.replaceChildren();

    try {
      const module = await this.load(entry);
      const unmount = await module.mount(this.outlet, {
        ...this.baseContext,
        basePath: entry.routePrefix,
      });
      this.current = { name: entry.name, unmount };
    } catch (error) {
      console.error(`Failed to load micro-frontend "${entry.name}"`, error);
      this.outlet.textContent = "This part of the store is temporarily unavailable.";
    }
  }

  private load(entry: ManifestEntry): Promise<MicroFrontendModule> {
    let pending = this.cache.get(entry.name);
    if (!pending) {
      pending = import(/* webpackIgnore: true */ entry.entryUrl) as Promise<MicroFrontendModule>;
      this.cache.set(entry.name, pending);
    }
    return pending;
  }
}

async function startShell(): Promise<void> {
  const manifest = (await (await fetch("/mfe-manifest.json")).json()) as ManifestEntry[];
  const outlet = document.querySelector<HTMLElement>("#app")!;
  const badge = document.querySelector<HTMLElement>("#cart-count")!;

  const host = new MicroFrontendHost(outlet, manifest, {
    locale: navigator.language,
    getAccessToken: () => fetch("/auth/token").then((r) => r.text()),
    navigate: (path) => {
      history.pushState(null, "", path);
      void host.show(path);
    },
  });

  window.addEventListener("popstate", () => void host.show(location.pathname));
  window.addEventListener("cart:item-added", (event) => {
    badge.textContent = String(Number(badge.textContent ?? "0") + event.detail.quantity);
  });

  await host.show(location.pathname);
}

void startShell();
```

एक टीम का micro-frontend अनुबंध लागू करता है। यह आंतरिक रूप से कोई भी framework उपयोग कर सकता है; यह उदाहरण छोटा रखने के लिए सादा DOM कोड उपयोग करता है।

```typescript
// product-detail/entry.ts, built and deployed by the product team
import type { MicroFrontendModule, CartItemAddedDetail } from "@shop/mfe-contract";

interface Product { sku: string; name: string; priceCents: number }

export const mount: MicroFrontendModule["mount"] = async (element, context) => {
  const sku = location.pathname.slice(context.basePath.length).replace(/^\//, "");
  const token = await context.getAccessToken();
  const response = await fetch(`/api/catalog/products/${encodeURIComponent(sku)}`, {
    headers: { authorization: `Bearer ${token}` },
  });
  const product = (await response.json()) as Product;

  const price = new Intl.NumberFormat(context.locale, { style: "currency", currency: "USD" })
    .format(product.priceCents / 100);

  const section = document.createElement("section");
  section.innerHTML = `<h1></h1><p class="price"></p><button type="button">Add to cart</button>`;
  section.querySelector("h1")!.textContent = product.name;
  section.querySelector(".price")!.textContent = price;

  const onAdd = () => {
    const detail: CartItemAddedDetail = { sku: product.sku, quantity: 1 };
    window.dispatchEvent(new CustomEvent("cart:item-added", { detail }));
  };
  section.querySelector("button")!.addEventListener("click", onAdd);
  element.append(section);

  return () => {
    section.querySelector("button")?.removeEventListener("click", onAdd);
    section.remove();
  };
};
```

ध्यान दें कि क्या साझा है और क्या नहीं। टीमें एक केवल-type अनुबंध package और एक DOM event नाम साझा करती हैं। वे एक store, एक router instance, या एक-दूसरे के घटक साझा नहीं करतीं। shell एक विफल load पकड़ता है और पूरे पृष्ठ के बजाय उस क्षेत्र को घटाता है, जो एक [बल्कहेड](../बल्कहेड/) का front-end संस्करण है।

## कब उपयोग करें

- कई टीमें (मोटे तौर पर तीन या अधिक) एक web product पर काम करती हैं और एक-दूसरे के releases रोकती रहती हैं।
- आपका back end पहले से व्यावसायिक क्षमता द्वारा बँटा है और आप चाहते हैं कि front-end स्वामित्व उन्हीं रेखाओं का पालन करे।
- आप एक legacy front end को धीरे-धीरे migrate कर रहे हैं और पुराने और नए कोड को महीनों या वर्षों तक एक ही पृष्ठों पर सह-अस्तित्व की ज़रूरत है।
- product के अलग क्षेत्रों की वास्तव में अलग बदलाव दरें, जोखिम profiles, या performance ज़रूरतें हैं।
- आप एक platform प्रयास में निवेश कर सकते हैं: एक shell, एक manifest, एक design system, और bundles के पार observability।

## कब उपयोग न करें

- एक या दो टीमें पूरे front end की स्वामी हैं। स्पष्ट module सीमाओं वाला एक सुसंरचित अकेला application सरल और तेज़ है।
- product छोटा है, या जिन “क्षेत्रों” को आप बाँटेंगे वे हर screen पर कसकर गुँथे हैं।
- performance बजट सख़्त हैं और आप दोहराए framework runtimes या अतिरिक्त network round trips वहन नहीं कर सकते।
- आप इसे मुख्य रूप से हर टीम को एक अलग framework चुनने देने के लिए चाहते हैं। तकनीकी स्वतंत्रता एक दुष्प्रभाव है, लक्ष्य नहीं; अनियंत्रित, यह एक असंगत product और एक कठिन-कर्मचारी codebase उत्पन्न करती है।
- कोई shell, design system, और integration testing का स्वामी नहीं होगा। उस platform काम के बिना, micro-frontends एक खंडित उपयोगकर्ता अनुभव बन जाते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| टीमें स्वतंत्र रूप से deploy करती हैं और केवल अपना टुकड़ा roll back करती हैं | जब bundles निर्भरताएँ दोहराते हैं तो बड़ा कुल payload |
| छोटे, अधिक केंद्रित codebases जिन्हें समझना आसान है | परिचालन जटिलता: manifests, versioning, कई pipelines |
| स्वामित्व व्यावसायिक क्षमताओं और back-end सर्विसों के साथ संरेखित होता है | एक design system लागू न होने पर दृश्य और व्यवहारिक असंगति |
| एक legacy front end से क्रमिक migration | cross-cutting चिंताओं (auth, analytics, routing) को स्पष्ट डिज़ाइन चाहिए |
| विफलताओं को पृष्ठ के एक क्षेत्र तक अलग किया जा सकता है | पूरे product का end-to-end testing और स्थानीय development कठिन हैं |

केंद्रीय तनाव टीम स्वायत्तता और product सुसंगतता के बीच है। आप एक टीम को जो हर स्वतंत्रता देते हैं (इसका अपना framework, इसकी अपनी release लय, इसकी अपनी state) वह सुसंगतता की एक डिग्री है जिसे आपको कहीं और वापस पाना पड़ता है, आमतौर पर एक साझा design system, एक सख़्त अनुबंध, और एक platform टीम के ज़रिए। micro-frontends तब लाभ देते हैं जब टीमों के बीच समन्वय आपकी सबसे बड़ी लागत है। जब समन्वय सस्ता है, तो पैटर्न कोई लागत हटाए बिना लागत जोड़ता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक integration बिंदु चुनें।** server-पक्ष रचना (उदाहरण के लिए [Edge Side Includes](https://en.wikipedia.org/wiki/Edge_Side_Includes) या एक रचना सर्विस) तेज़ पहला paint देती है और [सर्वर-साइड रेंडरिंग](../सर्वर-साइड-रेंडरिंग/) के साथ काम करती है। browser में run-time रचना, जैसे उदाहरण में, सबसे लचीली है। packages के ज़रिए build-time रचना सबसे आसान है, और यह स्वतंत्र deployment छोड़ देती है।
- **custom elements को एक तटस्थ सीमा के रूप में उपयोग करें।** [Web Components](https://en.wikipedia.org/wiki/Web_Components) एक टीम को एक `<product-reviews>` element ship करने देते हैं जिसे कोई भी shell रख सकता है, framework की परवाह किए बिना।
- **runtimes जान-बूझकर साझा करें।** webpack Module Federation जैसे उपकरण bundles के बीच एक framework की एक अकेली प्रति साझा कर सकते हैं। साझा runtimes payload घटाते हैं और version युग्मन भी फिर से लाते हैं, इसलिए सावधानी से pin करें।
- **styles अलग करें।** class नामों में prefix लगाएँ, CSS Modules उपयोग करें, या एक shadow root में render करें ताकि एक टीम का CSS दूसरे की style न बदल सके।
- **संचार पतला रखें।** URL और DOM events को प्राथमिकता दें। अगर आप स्वयं को एक साझा global store बनाते पाते हैं, तो सीमाएँ शायद ग़लत हैं।
- **अनुबंध परखें।** mount अनुबंध और event payloads को एक API की तरह मानें। [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/) front-end सीमाओं के लिए भी काम करते हैं।
- **एक strangler के साथ migrate करें।** legacy application से एक नए micro-frontend तक एक बार में एक पथ route करें, [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/) का front-end रूप।

## ज्ञात उपयोग

- कैम जैक्सन का martinfowler.com पर लेख एक कार्यशील demo application के साथ आता है, और ThoughtWorks Technology Radar ने कई संस्करणों में इस तकनीक को दिखाया है।
- सिंगल-स्पा browser में उदाहरण जैसे एक lifecycle अनुबंध के ज़रिए micro-frontends रचने के लिए एक open-source framework है।
- वेबपैक 5 ने Module Federation प्रस्तुत किया, जिसे कई टीमें स्वतंत्र रूप से deploy किए bundles के बीच कोड लोड और साझा करने के लिए उपयोग करती हैं।
- माइकल गीयर्स की पुस्तक और micro-frontends.org site e-commerce में उपयोग किए एक custom-element दृष्टिकोण का वर्णन करती हैं।

## संबंधित पैटर्न

- [माइक्रोसर्विस आर्किटेक्चर](../माइक्रोसर्विस-आर्किटेक्चर/): वह back-end पैटर्न जिसे micro-frontends interface तक बढ़ाते हैं।
- [बैकएंड्स फ़ॉर फ़्रंटएंड्स](../बैकएंड्स-फ़ॉर-फ़्रंटएंड्स/): हर micro-frontend को इसके लिए आकार दिया एक back end देता है।
- [ऐप शेल](../ऐप-शेल/): वह स्थिर frame जिसे container shell आमतौर पर पहले render करता है।
- [कॉनवे का नियम](../कॉनवे-का-नियम/): वह संगठनात्मक बल जो विभाजन को प्रेरित करता है।
- [स्ट्रीम-अलाइन्ड टीम](../स्ट्रीम-अलाइन्ड-टीम/): वह टीम आकार जो शुरू से अंत तक एक micro-frontend का स्वामी है।
- [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/): एक front-end monolith से सामान्य migration पथ।
- [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/): सरल विकल्प जब आपको स्वतंत्र deployment के बिना सीमाएँ चाहिए।
- [आइलैंड्स आर्किटेक्चर](../आइलैंड्स-आर्किटेक्चर/): यह भी स्वतंत्र हिस्सों से एक पृष्ठ रचता है, लेकिन एक codebase के भीतर performance के लिए, टीम स्वायत्तता के लिए नहीं।

## संदर्भ और आगे पढ़ने के लिए

- Cam Jackson, “Micro Frontends”, martinfowler.com, 2019। <https://martinfowler.com/articles/micro-frontends.html>
- Michael Geers, *Micro Frontends in Action*, Manning, 2020। <https://www.manning.com/books/micro-frontends-in-action>
- Michael Geers, “Micro Frontends: extending the microservice idea to frontend development”। <https://micro-frontends.org/>
- Luca Mezzalira, *Building Micro-Frontends*, O'Reilly Media, 2021।
- ThoughtWorks Technology Radar, “Micro frontends”। <https://www.thoughtworks.com/radar/techniques/micro-frontends>
- webpack दस्तावेज़ीकरण, “Module Federation”। <https://webpack.js.org/concepts/module-federation/>
- single-spa दस्तावेज़ीकरण। <https://single-spa.js.org/>
- MDN Web Docs, “Web Components”। <https://developer.mozilla.org/en-US/docs/Web/API/Web_components>
- Wikipedia, “Micro frontend”। <https://en.wikipedia.org/wiki/Micro_frontend>
