---
title: एटॉमिक डिज़ाइन
slug: एटॉमिक-डिज़ाइन
category: user-interface
kind: pattern
summary: interfaces को घटकों के एक पदानुक्रम (atoms, molecules, organisms, templates, और pages) से बनाएँ ताकि एक design system छोटे, फिर से उपयोग योग्य हिस्सों से पूर्ण screens तक बढ़े।
aliases:
  - एटॉमिक डिज़ाइन
  - परमाणु डिज़ाइन
  - एटॉमिक वेब डिज़ाइन
  - Atomic Design
  - Atomic Web Design
tags:
  - design-systems
  - components
  - frontend
  - ui-architecture
related:
  - कंपोज़िट
  - कंपाउंड-कंपोनेंट
  - कंटेनर-प्रेज़ेंटेशनल-कंपोनेंट
  - माइक्रो-फ़्रंटएंड
  - प्रोवाइडर
  - हायर-ऑर्डर-कंपोनेंट
---
# एटॉमिक डिज़ाइन

## सारांश

Atomic Design interface design systems बनाने की एक पद्धति है, जिसे Brad Frost ने 2013 में प्रस्तुत किया। यह रसायन विज्ञान का एक रूपक उधार लेता है: atoms (बटन और इनपुट जैसे बुनियादी elements) molecules (एक search field) में मिलते हैं, molecules organisms (एक site header) में, organisms templates (वास्तविक सामग्री के बिना पृष्ठ layouts) में व्यवस्थित होते हैं, और templates तब pages बनते हैं जब वास्तविक सामग्री डाली जाती है। स्तर designers और developers को एक साझा शब्दावली और रचना की एक दिशा देते हैं: नीचे छोटे, सामान्य हिस्से, ऊपर विशिष्ट screens।

## अन्य नाम

एटॉमिक वेब डिज़ाइन (Atomic web design), Frost के मूल 2013 लेख का शीर्षक।

## उद्देश्य

एक टीम को interfaces को फिर से उपयोग योग्य घटकों में विघटित करने, उन्हें वापस screens में रचने, और परिणाम के बारे में बात करने का एक सुसंगत तरीक़ा दें, ताकि design system और product क़दम से क़दम मिलाकर रहें और वही बटन 14 थोड़े अलग रंगों में फिर से न बनाया जाए।

## समस्या

एक online retailer ने अपना web store छह वर्षों और चार redesigns में बढ़ाया है। एक front-end audit 23 बटन शैलियाँ, 9 अलग product card कार्यान्वयन (हर उस टीम के लिए एक जिसे एक product card चाहिए था), अलग keyboard व्यवहार वाले तीन search boxes, और एक checkout पृष्ठ पाता है जो एक ऐसा font आकार उपयोग करता है जो कहीं और नहीं दिखता। designers हर सुविधा के लिए पूर्ण-पृष्ठ mockups देते हैं; developers हर mockup को एक-बार के markup में काटते हैं। कोई नहीं कह सकता कि कौन सा card “वह” card है, इसलिए अगली टीम एक दसवाँ बनाती है।

लागत हर जगह दिखती है। एक brand रंग बदलाव में एक sprint लगता है। search box के accessibility सुधार तीन में से एक पर लागू होते हैं। designers और developers एक-दूसरे से परे बहस करते हैं क्योंकि “the product tile”, “the item card”, और “ProductBox” तीन शब्दावलियों में एक ही चीज़ हैं। पृष्ठ-दर-पृष्ठ डिज़ाइन ने पृष्ठों का एक ढेर उत्पन्न किया, एक सिस्टम नहीं।

टीम में इस बात के मॉडल की कमी है कि टुकड़े कैसे संबंधित हैं: कौन से हिस्से मौलिक हैं, कौन से संयोजन हैं, और संयोजन कैसे screens बनते हैं।

## संदर्भ और प्रभावी कारक

- **interfaces दोहराए जाने वाले हिस्सों से बनते हैं।** वही कुछ elements सैकड़ों जगहों पर दिखते हैं।
- **पृष्ठ डिज़ाइन की ग़लत इकाई हैं।** responsive layouts, कई screen आकार, और घटक frameworks स्थिर पृष्ठ को एक ख़राब अमूर्तता बनाते हैं; screens जोड़ी जाती हैं, खींची नहीं जातीं।
- **संगति और स्वायत्तता एक-दूसरे के विरुद्ध खींचती हैं।** टीमें एक केंद्रीय डिज़ाइन समूह की प्रतीक्षा किए बिना ship करना चाहती हैं, लेकिन उपयोगकर्ता एक सुसंगत product चाहते हैं।
- **साझा भाषा घर्षण घटाती है।** designers, developers, और product managers को एक ही चीज़ को एक ही तरह से नाम देना चाहिए।
- **अमूर्तता की एक क़ीमत है।** हर सामान्य घटक एक स्थानीय घटक से बदलने में कठिन है, क्योंकि इसका हर उपयोगकर्ता प्रभावित होता है।
- **संदर्भ मायने रखता है।** एक घटक तभी सही या ग़लत दिखता है जब आप इसे एक वास्तविक layout में वास्तविक सामग्री के साथ देखते हैं।

## समाधान

interface को पाँच स्तरों के रूप में व्यवस्थित करें, हर एक नीचे वाले से बना:

- **Atoms**: सबसे छोटे सार्थक elements, जैसे एक बटन, एक text इनपुट, एक label, एक मूल्य, एक icon। कोड में, ये native elements को लपेटते हैं और design tokens (रंग, spacing, typography के लिए नामित मान) लागू करते हैं। atoms के नीचे tokens स्वयं बैठते हैं, जिन्हें कई design systems एक subatomic परत मानते हैं।
- **Molecules**: atoms के छोटे समूह जो एक काम वाली इकाई के रूप में एक साथ काम करते हैं, जैसे एक search field (label, इनपुट, और बटन) या एक मात्रा stepper।
- **Organisms**: एक interface के बड़े, विशिष्ट खंड जो molecules और atoms से बने हैं, जैसे एक site header, एक product grid, या एक checkout सारांश। organisms वह जगह हैं जहाँ घटक एक product के पहचानने योग्य हिस्सों जैसे दिखने लगते हैं।
- **Templates**: पृष्ठ-स्तर layouts जो organisms को एक संरचना में रखते हैं, अंतिम सामग्री के बिना सामग्री कंकाल दिखाते हुए। एक template “क्या कहाँ जाता है” का उत्तर देता है और यथार्थवादी लंबाई की प्रतिनिधि सामग्री के साथ परखा जाता है।
- **Pages**: वास्तविक सामग्री और वास्तविक डेटा के साथ templates के विशिष्ट instances। pages वह जगह हैं जहाँ आप परखते हैं कि सिस्टम टिकता है या नहीं: लंबे product नाम, अनुपस्थित images, ख़ाली search परिणाम।

Frost ज़ोर देते हैं कि यह एक मानसिक मॉडल है, एक रैखिक प्रक्रिया नहीं। आप पहले हर atom और अंत में pages डिज़ाइन नहीं करते; आप स्तरों के बीच चलते हैं, pages देखकर atoms खोजते हैं और उन्हें pages में देखकर atoms परखते हैं। प्रतिभागी स्वयं स्तर हैं, उनके नीचे design tokens, और एक pattern library (एक जीवित catalog, जैसे Storybook या Pattern Lab) जहाँ हर घटक को अलग-थलग देखा और परखा जा सकता है।

Atomic Design एक design system के लिए एक वर्गीकरण और रचना अनुशासन है, एक कोड-स्तर डिज़ाइन पैटर्न नहीं। संरचनात्मक रूप से, घटकों वाले घटक [कंपोज़िट](../कंपोज़िट/) पैटर्न है; Atomic Design एक शब्दावली और नियम जोड़ता है कि कौन सा स्तर किसे रख सकता है। यह [कंटेनर-प्रेज़ेंटेशनल कंपोनेंट](../कंटेनर-प्रेज़ेंटेशनल-कंपोनेंट/) से भी भिन्न है, जो घटकों को आकार के बजाय ज़िम्मेदारी (डेटा बनाम प्रदर्शन) से बाँटता है; दोनों अच्छी तरह मिलते हैं, pages containers के रूप में और नीचे सब कुछ presentational के रूप में काम करते हुए।

## संरचना

```mermaid
flowchart BT
    Tokens["Design tokens: color, space, type"] --> Atoms
    Atoms["Atoms: Button, TextInput, Price, Thumbnail"] --> Molecules
    Molecules["Molecules: SearchField, ProductCard"] --> Organisms
    Organisms["Organisms: SiteHeader, ProductGrid"] --> Templates
    Templates["Templates: CatalogTemplate (layout slots)"] --> Pages
    Pages["Pages: CatalogPage (real data)"]
```

हर स्तर केवल अपने नीचे के स्तरों पर निर्भर है। tokens atoms को खिलाते हैं; atoms उन्हें उपयोग करने वाले molecules के बारे में कुछ नहीं जानते। templates slots परिभाषित करते हैं और organisms स्वीकार करते हैं; pages डेटा fetch करते हैं और templates भरते हैं। एक token या atom में एक बदलाव इससे बने हर घटक से होकर ऊपर की ओर लहराता है, जो बात है: एक सुधार, हर जगह लागू।

## उदाहरण

React और TypeScript में retailer का catalog, एक समय में एक स्तर। styling CSS में रहती है जो tokens को custom properties के रूप में पढ़ता है; यहाँ केवल संरचना दिखाई गई है।

```tsx
// tokens.ts: the subatomic layer
export const tokens = {
  color: { brand: "#0b5fff", danger: "#c62828", text: "#1a1a1a" },
  space: { xs: "4px", sm: "8px", md: "16px", lg: "24px" },
  radius: { sm: "4px", md: "8px" },
} as const;

// atoms.tsx
import type { ComponentPropsWithoutRef, ReactNode } from "react";

type ButtonProps = ComponentPropsWithoutRef<"button"> & { variant?: "primary" | "secondary" };

export function Button({ variant = "primary", className = "", ...rest }: ButtonProps) {
  return <button className={`btn btn--${variant} ${className}`} {...rest} />;
}

export function TextInput(props: ComponentPropsWithoutRef<"input">) {
  return <input className="text-input" {...props} />;
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function Price({ cents, compareAtCents }: { cents: number; compareAtCents?: number }) {
  return (
    <span className="price">
      {usd.format(cents / 100)}
      {compareAtCents !== undefined && compareAtCents > cents && (
        <s className="price__was">{usd.format(compareAtCents / 100)}</s>
      )}
    </span>
  );
}

export function Thumbnail({ src, alt }: { src?: string; alt: string }) {
  return src ? <img className="thumb" src={src} alt={alt} loading="lazy" /> : <div className="thumb thumb--empty" />;
}

export function Heading({ level, children }: { level: 2 | 3; children: ReactNode }) {
  const Tag = level === 2 ? "h2" : "h3";
  return <Tag className={`heading heading--${level}`}>{children}</Tag>;
}
```

molecules एक काम के आसपास atoms मिलाते हैं। वे अंतःक्रिया state के छोटे टुकड़ों के मालिक हैं, लेकिन कोई डेटा fetching नहीं।

```tsx
// molecules.tsx
import { useId, useState, type FormEvent } from "react";
import { Button, Heading, Price, TextInput, Thumbnail } from "./atoms";

export function SearchField({ onSearch, initial = "" }: { onSearch: (q: string) => void; initial?: string }) {
  const [query, setQuery] = useState(initial);
  const id = useId();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSearch(query.trim());
  };
  return (
    <form role="search" className="search-field" onSubmit={submit}>
      <label htmlFor={id}>Search products</label>
      <TextInput id={id} type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
      <Button type="submit">Search</Button>
    </form>
  );
}

export interface ProductSummary {
  sku: string;
  name: string;
  imageUrl?: string;
  priceCents: number;
  compareAtCents?: number;
  inStock: boolean;
}

export function ProductCard({ product, onAdd }: { product: ProductSummary; onAdd: (sku: string) => void }) {
  return (
    <article className="product-card">
      <Thumbnail src={product.imageUrl} alt={product.name} />
      <Heading level={3}>{product.name}</Heading>
      <Price cents={product.priceCents} compareAtCents={product.compareAtCents} />
      <Button disabled={!product.inStock} onClick={() => onAdd(product.sku)}>
        {product.inStock ? "Add to cart" : "Out of stock"}
      </Button>
    </article>
  );
}
```

organisms molecules को पहचानने योग्य खंडों में जोड़ते हैं; template layout slots परिभाषित करता है; page वास्तविक डेटा जोड़ता है। केवल page जानता है कि डेटा कहाँ से आता है।

```tsx
// organisms.tsx
import type { ReactNode } from "react";
import { Heading } from "./atoms";
import { ProductCard, SearchField, type ProductSummary } from "./molecules";

export function SiteHeader({ cartCount, onSearch }: { cartCount: number; onSearch: (q: string) => void }) {
  return (
    <header className="site-header">
      <a href="/" className="site-header__logo">Northwind Outfitters</a>
      <SearchField onSearch={onSearch} />
      <a href="/cart" aria-label={`Cart, ${cartCount} items`}>Cart ({cartCount})</a>
    </header>
  );
}

export function ProductGrid({ title, products, onAdd }: {
  title: string;
  products: readonly ProductSummary[];
  onAdd: (sku: string) => void;
}) {
  return (
    <section className="product-grid" aria-label={title}>
      <Heading level={2}>{title}</Heading>
      {products.length === 0 ? (
        <p>No products match your search.</p>
      ) : (
        <ul>
          {products.map((p) => (
            <li key={p.sku}><ProductCard product={p} onAdd={onAdd} /></li>
          ))}
        </ul>
      )}
    </section>
  );
}

// templates.tsx
export function CatalogTemplate({ header, sidebar, main }: { header: ReactNode; sidebar: ReactNode; main: ReactNode }) {
  return (
    <div className="catalog-layout">
      <div className="catalog-layout__header">{header}</div>
      <aside className="catalog-layout__sidebar">{sidebar}</aside>
      <main className="catalog-layout__main">{main}</main>
    </div>
  );
}

// pages/CatalogPage.tsx
import { useEffect, useState } from "react";

declare function fetchProducts(query: string): Promise<ProductSummary[]>;
declare function addToCart(sku: string): Promise<number>; // resolves the new cart count
declare function CategoryFilters(): ReactNode;

export function CatalogPage() {
  const [query, setQuery] = useState("");
  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => {
    let current = true;
    fetchProducts(query).then((result) => { if (current) setProducts(result); });
    return () => { current = false; };
  }, [query]);

  const add = (sku: string) => void addToCart(sku).then(setCartCount);

  return (
    <CatalogTemplate
      header={<SiteHeader cartCount={cartCount} onSearch={setQuery} />}
      sidebar={<CategoryFilters />}
      main={<ProductGrid title={query ? `Results for "${query}"` : "All products"} products={products} onAdd={add} />}
    />
  );
}
```

हर घटक pattern library में प्रतिनिधि states के साथ दिखता है: 90-अक्षर नाम के साथ, बिना image के, sale पर, और stock से बाहर `ProductCard`। जिस checkout टीम को एक product card चाहिए उसके पास अब फिर से उपयोग करने के लिए एक है, और brand रंग एक token में रहता है।

## कब उपयोग करें

- आप कई टीमों या products द्वारा साझा एक design system बना रहे हैं या बचा रहे हैं।
- designers और developers को interface हिस्सों के लिए एक साझा शब्दावली चाहिए।
- वही interface elements कई screens में दोहराए जाते हैं, और असंगति एक दृश्य समस्या है।
- आप एक घटक framework (React, Vue, Angular, Svelte, Web Components) में काम करते हैं जहाँ रचना स्वाभाविक इकाई है।
- आप एक pattern library अनुरक्षित करते हैं और इसे व्यवस्थित करने का एक सुसंगत तरीक़ा चाहते हैं।

## कब उपयोग न करें

- मुट्ठी भर screens और एक developer वाला एक छोटा app या prototype। वर्गीकरण की लागत इसकी बचत से अधिक है।
- जब टीम बनाने से अधिक समय “क्या यह एक molecule है या एक organism?” पर बहस में बिताएगी। इसके बजाय सादी श्रेणियाँ (primitives, components, layouts) उपयोग करें।
- जब घटक वास्तव में एक-बार के और domain-विशिष्ट हों। उन्हें फिर से उपयोग योग्य स्तरों में मजबूर करना समय-पूर्व अमूर्तताएँ बनाता है जिन्हें कोई और उपयोग नहीं करता।
- एक कोड folder संरचना के रूप में जिसका हर टीम को शाब्दिक रूप से पालन करना होगा। स्तर संबंधों का वर्णन करते हैं; `atoms/` और `molecules/` नाम की directories घर्षण बन सकती हैं जब घटक स्तरों के बीच चलते हैं।
- जब स्वतंत्र टीमों को अलग stacks के साथ स्वतंत्र schedules पर ship करना हो। साझा atoms मदद करते हैं, लेकिन एक साझा घटक tree के बजाय tokens और दिशानिर्देशों के ज़रिए संगति लागू करें, जैसा [माइक्रो-फ़्रंटएंड](../माइक्रो-फ़्रंटएंड/) में।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| designers और developers के लिए साझा शब्दावली | स्तर सीमाएँ धुंधली हैं, और वर्गीकरण बहसें समय बर्बाद करती हैं |
| संगति: एक atom में एक सुधार हर जगह लागू होता है | निम्न-स्तर घटकों में बदलावों का विस्फोट दायरा विस्तृत है |
| फिर से उपयोग को प्रोत्साहित करता है और duplicate घटकों को हतोत्साहित करता है | अति-अमूर्तता: बहुत अधिक props वाले सामान्य घटक |
| pattern library घटकों को अलग-थलग परखने योग्य बनाती है | सिस्टम का निरंतर स्वामित्व और शासन चाहिए |
| templates और pages यथार्थवादी सामग्री के साथ घटक परखते हैं | रसायन रूपक नए लोगों और हितधारकों को भ्रमित कर सकता है |

केंद्रीय तनाव फिर से उपयोग और फिट के बीच है। एक घटक जितना अधिक सामान्य और निम्न-स्तर है, उतनी अधिक जगहें इसे उपयोग कर सकती हैं, और किसी को तोड़े बिना इसे बदलना उतना ही कठिन है। Atomic Design आपको फिर से उपयोग योग्य कोर खोजने के लिए धकेलता है, जो बटनों और इनपुट के लिए सही है और अक्सर एक सुविधा-विशिष्ट panel के लिए ग़लत। स्तरों को एक सोचने के उपकरण के रूप में मानें, वास्तव में विशिष्ट घटकों को एक दूसरे उपयोग के दिखने तक स्थानीय रखें, और tokens और कुछ अच्छी तरह परखे atoms को अधिकांश संगति वहन करने दें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक interface inventory से शुरू करें।** product में हर बटन, इनपुट, और card का screenshot लें और उन्हें समूहित करें। आप जो duplicates पाते हैं वे आपके पहले atoms और molecules हैं।
- **पहले tokens।** रंग, spacing, typography, radius, और motion मान नामित tokens के रूप में, एक ऐसे प्रारूप में प्रकाशित जिसे हर platform उपभोग कर सके। Design Tokens Community Group एक मानक प्रारूप पर काम करता है।
- **atoms native elements को लपेटते हैं।** native props आगे पास करें (जैसा `ComponentPropsWithoutRef<"button">` करता है) ताकि accessibility attributes और event handlers विशेष मामलों के बिना काम करें।
- **डेटा को निचले स्तरों से बाहर रखें।** atoms, molecules, और organisms props लेते हैं; pages fetch करते हैं। यह घटकों को preview योग्य और परखने योग्य रखता है।
- **states दस्तावेज़ित करें, केवल defaults नहीं।** लंबा पाठ, ख़ाली, loading, त्रुटि, अक्षम, दाएँ-से-बाएँ, और dark mode।
- **विन्यास पर रचना उपयोग करें।** जब एक molecule में एक दर्जन boolean props उग आएँ, इसे बाँटें, या [कंपाउंड कंपोनेंट](../कंपाउंड-कंपोनेंट/) की शैली में slots उजागर करें।
- **version और शासन करें।** library को एक versioned package के रूप में प्रकाशित करें, एक changelog लिखें, और तय करें कि नए घटकों की समीक्षा कौन करता है।
- **सही स्तर पर परखें।** atoms और molecules के लिए pattern library में visual regression और accessibility जाँचें; pages के लिए integration tests।

## ज्ञात उपयोग

- पैटर्न लैब, Brad Frost, Dave Olsen, और Brian Muenzenmeyer द्वारा अनुरक्षित एक open-source pattern library उपकरण, atomic स्तरों के आसपास बना है।
- स्टोरीबुक घटकों को atomic स्तर द्वारा सूचीबद्ध करने के लिए व्यापक रूप से उपयोग होता है, और Frost ने दोनों को जोड़ने के बारे में लिखा है।
- कई सार्वजनिक design systems अपने घटकों को उन परतों में व्यवस्थित करते हैं जो atoms, molecules, और organisms को प्रतिबिंबित करती हैं, भले ही वे अलग नाम उपयोग करें (उदाहरण के लिए primitives, components, और patterns)।

## संबंधित पैटर्न

- [कंपोज़िट](../कंपोज़िट/): नीचे का संरचनात्मक पैटर्न, जहाँ घटकों में घटक होते हैं; Atomic Design स्तर और नामकरण जोड़ता है।
- [कंपाउंड कंपोनेंट](../कंपाउंड-कंपोनेंट/): सहयोगी हिस्सों से लचीले molecules और organisms बनाने की एक तकनीक।
- [कंटेनर-प्रेज़ेंटेशनल कंपोनेंट](../कंटेनर-प्रेज़ेंटेशनल-कंपोनेंट/): ज़िम्मेदारी से बाँटता है; pages containers के रूप में, निचले स्तर presentational घटकों के रूप में काम करते हैं।
- [प्रोवाइडर](../प्रोवाइडर/): props पिरोए बिना हर स्तर को theme tokens और साझा context देता है।
- [हायर-ऑर्डर कंपोनेंट](../हायर-ऑर्डर-कंपोनेंट/): स्तरों में घटकों में व्यवहार जोड़ने का एक पुराना तरीक़ा, अब अक्सर hooks से बदला गया।
- [माइक्रो-फ़्रंटएंड](../माइक्रो-फ़्रंटएंड/): स्वतंत्र रूप से deploy किए frontends जो अपने organisms और pages के मालिक रहते हुए atoms और tokens साझा कर सकते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Brad Frost, *Atomic Design*, स्व-प्रकाशित, 2016। online मुफ़्त पढ़ने के लिए। <https://atomicdesign.bradfrost.com/>
- Brad Frost, “Atomic Design Methodology”, *Atomic Design* का अध्याय 2। <https://atomicdesign.bradfrost.com/chapter-2/>
- Brad Frost, “Atomic Web Design”, bradfrost.com, 2013। मूल लेख। <https://bradfrost.com/blog/post/atomic-web-design/>
- Brad Frost, “Atomic Design and Storybook”, bradfrost.com। <https://bradfrost.com/blog/post/atomic-design-and-storybook/>
- Alla Kholmatova, *Design Systems: A practical guide to creating design languages for digital products*, Smashing Magazine, 2017। <https://www.smashingmagazine.com/design-systems-book/>
- Pattern Lab दस्तावेज़ीकरण। <https://patternlab.io/>
- Design Tokens Community Group, W3C। <https://www.designtokens.org/>
- Storybook दस्तावेज़ीकरण। <https://storybook.js.org/>
- Wikipedia, “Design system”। <https://en.wikipedia.org/wiki/Design_system>
