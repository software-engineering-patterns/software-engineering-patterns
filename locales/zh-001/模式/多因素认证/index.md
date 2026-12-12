---
title: 多因素认证
slug: 多因素认证
category: security
kind: pattern
summary: 在把一次登录视为已通过身份验证之前，要求来自至少两种独立证据（你知道的东西、你拥有的东西或你本身的特征）的证明。
aliases:
  - MFA
  - 双因素认证
  - 2FA
  - 升级认证
  - Two-Factor Authentication
  - Step-Up Authentication
tags:
  - authentication
  - identity
  - account-security
related:
  - 加盐密码哈希
  - 单点登录
  - 联合身份
  - 零信任架构
  - 纵深防御
  - 限流
  - 审计跟踪
  - api-密钥
---
# 多因素认证

## 概要

多因素认证（MFA）要求一个人用两种或更多种独立的证据来证明自己是谁：他们知道的东西（一个密码）、他们拥有的东西（一部手机、一把安全密钥）或者他们本身的特征（一枚指纹）。一个窃取了一个因素的攻击者，例如从一次泄露中获得了一个密码，仍然无法登录。最强的形式还把证明绑定到真正的网站上，这能挫败钓鱼攻击。

## 别名

当恰好使用两个因素时称为双因素认证（2FA）。当只在敏感操作时才要求第二个因素时称为升级认证（step-up authentication）。两步验证是一个相关的术语，但同一种类的两个步骤（两个密码）并不是多因素。

## 意图

让账户接管需要同时攻陷好几个独立的东西，使最常见的失败（一个被盗或被猜出的密码）不再足以冒充一个用户。

## 问题

你运营着一个薪资平台。每一位客户的管理员都用一个电子邮件地址和密码登录，并且可以为每一位员工更改银行账户信息。一个星期一，三位管理员报告说工资被转到了陌生的账户上。你的日志显示，有人从新的国家使用正确的密码成功登录。你的系统没有一个被攻破：这些管理员重复使用了从一个无关的购物网站泄漏出来的密码，而攻击者在你的登录页面上尝试了这些账号密码对。这就是[撞库攻击](https://en.wikipedia.org/wiki/Credential_stuffing)，它之所以有效，是因为一个密码是一个单一的、可复制的秘密。

更好的密码规则无法解决这个问题。用户会重复使用密码、遭受钓鱼攻击，并把密码输入到虚假的登录页面中。限流会减缓猜测，但一个第一次尝试就正确的密码会畅通无阻。你需要让登录依赖于某个只持有密码的攻击者所没有的东西。

## 背景与制约因素

- **密码会大规模泄漏。** 泄露语料库包含数十亿个凭据，而重复使用很常见。你无法控制用户在其他网站上做什么。
- **钓鱼的代价很低。** 一个令人信服的虚假登录页面可以捕获一个密码，而且常常还有一个一次性代码，并实时地把两者转发出去。
- **摩擦会损失登录。** 每一个额外的步骤都会流失一些用户，并产生支持工单，尤其是恢复请求。
- **设备会丢失。** 手机会被更换，安全密钥会被放错地方，而恢复正是许多 MFA 方案最薄弱的地方。
- **因素的强度各不相同。** 短信代码可能会被[SIM 卡交换](https://en.wikipedia.org/wiki/SIM_swap_scam)攻击截获或重定向。应用生成的代码能抵御这一点，但仍然可能被钓鱼。绑定到站点来源的公钥认证器能抵御钓鱼。
- **并非每一个操作都有同样的风险。** 阅读一份工资单和更改银行信息应当得到不同的保证级别。

## 解决方案

把身份验证视为收集证据，直到会话达到所需的保证级别。在第一个因素之后（通常是密码，像[加盐密码哈希](../加盐密码哈希/)中那样根据一个哈希进行检查），服务器并不签发一个完整的会话。它签发一个短期的、受限的“待定”状态，这个状态只能用来完成第二个因素。只有当第二个独立的因素被验证之后，服务器才会签发一个标记了所使用的因素以及身份验证时间的会话。

常见的第二因素，从较弱到较强：

- **短信或语音一次性代码。** 广泛可用，但容易受到截获和 SIM 卡交换的攻击。NIST SP 800-63B 把它们归类为受限的认证器。
- **基于时间的一次性密码（TOTP）。** 一个认证器应用根据一个共享秘密和当前时间推导出一个六位数的代码，如 RFC 6238 中所定义的那样。它可以离线工作并能抵御 SIM 卡交换，但一个钓鱼站点可以转发这个代码。
- **推送批准。** 服务器向一个已注册的应用发送一个提示。很方便，但用户可能会被反复的提示弄得疲惫不堪（“MFA 疲劳”），所以要添加数字匹配。
- **公钥认证器。** 使用 [WebAuthn](https://en.wikipedia.org/wiki/WebAuthn)（FIDO2，包括通行密钥）的安全密钥和平台认证器，用一个限定于站点来源的私钥对一个服务器质询进行签名。一个钓鱼域名收到的是一个它无法使用的签名，这让它们能够抵御钓鱼。

参与者有：

- **用户和认证器**：人，加上产生证据的设备或秘密。
- **验证器**：检查每一个因素、并跟踪哪些因素已经得到满足的登录服务。
- **注册服务**：在一次全新的身份验证之后注册认证器并生成恢复代码。
- **会话签发者**：签发记录了身份验证方法和时间的会话，使下游的代码可以要求升级认证。
- **恢复流程**：供丢失了一个因素的用户使用的路径，它必须至少和它所绕过的因素一样强。

## 结构

```mermaid
stateDiagram-v2
    [*] --> Anonymous
    Anonymous --> PasswordVerified: correct password
    Anonymous --> Anonymous: wrong password (rate limited)
    PasswordVerified --> Authenticated: valid second factor
    PasswordVerified --> Anonymous: timeout or too many failures
    Authenticated --> StepUpRequired: sensitive action, auth too old
    StepUpRequired --> Authenticated: fresh second factor
```

一个用户从匿名状态开始。一个正确的密码把他们推进到一个中间状态，这个状态除了出示第二个因素的权利之外什么也不授予，并且会在几分钟之内过期。一个有效的第二因素会产生一个完整的会话，记录下使用了哪些因素以及何时使用。之后，一个敏感操作，例如更改银行信息，会检查身份验证有多新鲜，如果太旧了，就让用户经过一次再次要求一个因素的升级认证。

## 示例

这个示例用 Node.js 的内置功能把 TOTP 实现为第二因素。它按照 RFC 6238 推导代码，在任一方向上接受一个时间步长的时钟漂移，并拒绝两次接受同一个代码，这是 RFC 6238 所推荐的。

```typescript
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const STEP_SECONDS = 30;
const DIGITS = 6;

function hotp(secret: Buffer, counter: bigint): string {
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(counter);
  const digest = createHmac("sha1", secret).update(message).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary = digest.readUInt32BE(offset) & 0x7fffffff;
  return (binary % 10 ** DIGITS).toString().padStart(DIGITS, "0");
}

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function base32(bytes: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31];
  return out;
}

export interface TotpEnrollment {
  secret: Buffer;     // store encrypted at rest
  lastUsedStep: bigint;
}

export function enrollTotp(issuer: string, account: string) {
  const secret = randomBytes(20);
  const label = encodeURIComponent(`${issuer}:${account}`);
  const uri = `otpauth://totp/${label}?secret=${base32(secret)}&issuer=${encodeURIComponent(issuer)}`;
  return { enrollment: { secret, lastUsedStep: -1n } satisfies TotpEnrollment, provisioningUri: uri };
}

export function verifyTotp(enrollment: TotpEnrollment, code: string, nowMs = Date.now()): bigint | null {
  if (!/^\d{6}$/.test(code)) return null;
  const current = BigInt(Math.floor(nowMs / 1000 / STEP_SECONDS));
  for (const drift of [0n, -1n, 1n]) {
    const step = current + drift;
    if (step <= enrollment.lastUsedStep) continue; // replay protection
    const expected = Buffer.from(hotp(enrollment.secret, step));
    if (timingSafeEqual(expected, Buffer.from(code))) return step;
  }
  return null;
}
```

登录流程让密码步骤和第二因素步骤保持分离，限制待定状态上的尝试次数，并记录会话是如何被验证的，使敏感操作可以要求一个最近的第二因素。

```typescript
interface PendingLogin { userId: string; expiresAt: number; attempts: number }
interface Session { userId: string; methods: ("pwd" | "otp")[]; authTime: number }

declare const users: {
  verifyPassword(email: string, password: string): Promise<string | null>;
  totpFor(userId: string): Promise<TotpEnrollment | null>;
  saveLastUsedStep(userId: string, step: bigint): Promise<void>;
};
declare const pending: Map<string, PendingLogin>;
declare const audit: (event: string, userId: string) => void;

const PENDING_TTL_MS = 5 * 60_000;
const MAX_OTP_ATTEMPTS = 5;
const STEP_UP_MAX_AGE_MS = 10 * 60_000;

export async function startLogin(email: string, password: string) {
  const userId = await users.verifyPassword(email, password);
  if (!userId) return { ok: false as const };
  const loginId = randomBytes(16).toString("base64url");
  pending.set(loginId, { userId, expiresAt: Date.now() + PENDING_TTL_MS, attempts: 0 });
  return { ok: true as const, loginId, next: "totp" as const };
}

export async function completeLogin(loginId: string, code: string): Promise<Session | null> {
  const state = pending.get(loginId);
  if (!state || state.expiresAt < Date.now()) return null;
  if (++state.attempts > MAX_OTP_ATTEMPTS) {
    pending.delete(loginId);
    audit("mfa.locked", state.userId);
    return null;
  }
  const enrollment = await users.totpFor(state.userId);
  const step = enrollment ? verifyTotp(enrollment, code) : null;
  if (step === null) return null;

  await users.saveLastUsedStep(state.userId, step);
  pending.delete(loginId);
  audit("mfa.success", state.userId);
  return { userId: state.userId, methods: ["pwd", "otp"], authTime: Date.now() };
}

export function requireRecentMfa(session: Session): void {
  const fresh = Date.now() - session.authTime <= STEP_UP_MAX_AGE_MS;
  if (!session.methods.includes("otp") || !fresh) {
    throw new Error("step_up_required"); // client re-prompts for a code
  }
}

// Usage: changing payout details requires a recent second factor.
export async function updateBankAccount(session: Session, iban: string) {
  requireRecentMfa(session);
  // ...persist the new IBAN and notify the user through a separate channel
}
```

注意待定状态不做什么：它不是一个会话，它不能读取数据，并且它会在五分钟之后或者五次错误的代码之后失效。保存 `lastUsedStep` 可以阻止一个偷看到一个代码的攻击者在同一个 30 秒的窗口之内重复使用它。为了抵御钓鱼，你会在 TOTP 旁边添加 WebAuthn；它的服务器端验证针对一个质询和来源的签名，这最好用一个有人维护的库来完成，而不是手工实现。

## 何时使用

- 任何可以转移资金、更改付款、读取敏感个人数据或管理其他账户的账户。
- 员工对电子邮件、源代码控制、云控制台、VPN 和生产系统的访问。
- 撞库攻击是一个已知风险的消费类应用，至少作为一个选项提供，并通过激励措施加以鼓励。
- 作为在诸如更改密码、添加收款人或导出数据之类的高风险操作之前的升级认证。
- 当合规框架要求时，例如 PCI DSS 对持卡人数据环境的管理访问的要求。

## 何时不使用

- 对于机器到机器的调用。程序无法携带一部手机；改为使用[双向 TLS](../双向-tls/)、工作负载身份或限定范围的[API 密钥](../api-密钥/)。
- 当你已经通过[单点登录](../单点登录/)或[联合身份](../联合身份/)把登录委托给一个身份提供者时。在提供者处强制执行 MFA，而不是在每一个应用程序中再添加一个单独的提示。
- 在一个已经经过强身份验证的会话的每一个请求上。反复的提示会训练用户不假思索地批准。
- 对于高价值账户只使用短信 MFA，在那里 SIM 卡交换和截获让它太弱了。改为提供基于应用的或抗钓鱼的因素。
- 在你拥有一个可靠的恢复流程之前。带着一个薄弱的“给我发一个重置链接”绕过路径的 MFA 大多只是表演。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 仅凭被盗或被重复使用的密码不再能接管账户 | 在登录和注册时增加了摩擦，带来可衡量的流失 |
| 抗钓鱼的因素能挫败实时转发攻击 | 账户恢复变得更难，并成为新的攻击目标 |
| 升级认证让你可以按操作把保证级别与风险匹配起来 | 更多的活动部件：注册、设备管理、备份代码 |
| 被监管机构、保险公司和客户广泛认可 | 短信和推送因素有用户可能意识不到的已知弱点 |
| 身份验证方法和时间成为可审计的会话事实 | 支持成本随着设备丢失和被锁定的用户而上升 |

核心矛盾在于保证与可用性之间，并且它在恢复中表现得最为尖锐。用户可能丢失的每一个因素都需要一条重新进入的途径，而无论那条途径是什么，它都会成为整个方案的实际强度。因此，强 MFA 意味着要设计多个认证器的注册、用[加盐密码哈希](../加盐密码哈希/)存储的一次性恢复代码，以及针对其余情况的人工验证回退，同时让日常的路径保持足够短，使人们不会去寻找绕过它的方法。

## 实现要点

- **对两个因素都进行限流。** 六位数的代码只有一百万个值。为每一次待定登录和每一个账户限制尝试次数，并在边缘应用[限流](../限流/)。
- **优先使用抗钓鱼的因素。** 首先提供 WebAuthn 安全密钥和通行密钥，其次是 TOTP，只把短信作为一个回退。
- **保护 TOTP 秘密。** 它们是共享秘密，所以要对静态的它们进行加密，例如使用[信封加密](../信封加密/)，并且在注册之后永远不要再次展示它们。
- **要求重新进行身份验证才能更改因素。** 添加或移除一个认证器本身就是一个敏感操作，需要一个全新的第二因素以及给用户的一条通知。
- **为推送使用数字匹配。** 让用户把登录界面上显示的数字输入到应用中，这能挫败盲目的批准。
- **记录方法。** 把身份验证方法和时间放进会话中（OpenID Connect 使用 `amr` 和 `auth_time` 声明），使服务可以强制执行升级认证。
- **用一个可注入的时钟进行测试。** TOTP 依赖于时间，所以在测试中传入 `nowMs`，而不是跨越 30 秒的步长进行休眠。
- **把每一个因素事件都记录**到一个[审计跟踪](../审计跟踪/)中：注册、移除、失败和锁定。

## 已知应用

- Google、Microsoft、Apple 和 GitHub 账户支持把 TOTP 应用、安全密钥和通行密钥作为第二因素。
- GitHub 从 2023 年开始逐步推行，要求在平台上发布代码的贡献者使用双因素认证。
- 诸如 Microsoft Entra ID、Okta 和 Auth0 之类的身份提供者提供条件访问策略，根据风险和资源要求 MFA。
- AWS 让管理员可以通过策略条件为控制台登录和特定的 API 操作要求 MFA。

## 相关模式

- [加盐密码哈希](../加盐密码哈希/)：在静态时保护第一个因素；MFA 防范的是它在使用中被盗。
- [单点登录](../单点登录/)：集中登录，使 MFA 只需在身份提供者处强制执行一次。
- [联合身份](../联合身份/)：把身份验证，包括 MFA，委托给一个受信任的外部提供者。
- [零信任架构](../零信任架构/)：要求对每一次访问进行强的、持续评估的身份验证。
- [纵深防御](../纵深防御/)：MFA 是一层；它并不取代监控、限流或最小权限。
- [限流](../限流/)：限制针对短的一次性代码的猜测。
- [审计跟踪](../审计跟踪/)：记录注册和身份验证事件，以供调查。
- [API 密钥](../api-密钥/)：机器凭据方面的对应物，它无法使用人的因素。

## 参考文献与延伸阅读

- National Institute of Standards and Technology，*Digital Identity Guidelines: Authentication and Authenticator Management*，NIST SP 800-63B-4，2025 年。<https://doi.org/10.6028/NIST.SP.800-63B-4>
- National Institute of Standards and Technology，*Digital Identity Guidelines: Authentication and Lifecycle Management*，NIST SP 800-63B，2017 年。<https://pages.nist.gov/800-63-3/sp800-63b.html>
- OWASP Cheat Sheet Series，“Multifactor Authentication Cheat Sheet”。<https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html>
- OWASP Cheat Sheet Series，“Authentication Cheat Sheet”。<https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html>
- D. M'Raihi、S. Machani、M. Pei 和 J. Rydell，“TOTP: Time-Based One-Time Password Algorithm”，RFC 6238，IETF，2011 年。<https://www.rfc-editor.org/rfc/rfc6238>
- D. M'Raihi、M. Bellare、F. Hoornaert、D. Naccache 和 O. Ranen，“HOTP: An HMAC-Based One-Time Password Algorithm”，RFC 4226，IETF，2005 年。<https://www.rfc-editor.org/rfc/rfc4226>
- W3C，“Web Authentication: An API for accessing Public Key Credentials, Level 2”，W3C 推荐标准，2021 年。<https://www.w3.org/TR/webauthn-2/>
- CISA，“Implementing Phishing-Resistant MFA”，情况说明书，2022 年。<https://www.cisa.gov/sites/default/files/publications/fact-sheet-implementing-phishing-resistant-mfa-508c.pdf>
- Wikipedia，“Multi-factor authentication”。<https://en.wikipedia.org/wiki/Multi-factor_authentication>
