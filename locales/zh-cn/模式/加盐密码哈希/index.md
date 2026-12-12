---
title: 加盐密码哈希
slug: 加盐密码哈希
category: security
kind: pattern
summary: 把密码存储为一个慢速的、内存困难的哈希函数在密码加上一个唯一的随机盐之上计算出的输出，绝不要存储为明文或可逆的密文。
aliases:
  - 密码哈希
  - 自适应密码哈希
  - 密码存储
  - Password Hashing
  - Adaptive Password Hashing
  - Password Storage
tags:
  - authentication
  - cryptography
  - credentials
related:
  - 多因素认证
  - api-密钥
  - 密钥管理
  - 信封加密
  - 纵深防御
  - 限流
  - 默认安全
---
# 加盐密码哈希

## 概要

永远不要存储一个用户的密码。存储一个由一个有意放慢的、加盐的单向函数（Argon2id、scrypt、bcrypt 或 PBKDF2）从它推导出来的值，连同盐和代价参数一起。在登录时，在提交的密码上重新计算这个函数并进行比较。如果数据库泄漏，攻击者不会直接得到任何密码，并且必须为每一个账户分别在每一次猜测上花费真实的计算时间。

## 别名

密码哈希（password hashing）、自适应密码哈希（adaptive password hashing）、密码存储（password storage）。所涉及的函数常常被称为密码哈希函数或基于密码的[密钥派生函数](https://en.wikipedia.org/wiki/Key_derivation_function)（KDF）。

## 意图

让一个被盗的凭据数据库尽可能地无用：没有可以读取的明文，没有攻击者可以在用户之间复用的共享工作，以及足够高的每次猜测代价，使只有弱密码会被攻破，而且只会被缓慢地攻破。

## 问题

你的预订平台有 400 万个客户账户。`users` 表的一个备份被意外地暴露在了一个公开的存储桶中。接下来会发生什么完全取决于一列。

如果它存储的是明文，每一个账户都会立即被攻陷，连同这些客户重复使用了这个密码的其他每一个网站。如果它存储的是用一个位于同一个配置仓库中的密钥加密的密码，再多一步之后结果也是一样的。如果它存储的是未加盐的 SHA-256 哈希，攻击者会在预先计算的[彩虹表](https://en.wikipedia.org/wiki/Rainbow_table)中查找它们，并在几分钟之内破解常见的密码；更糟糕的是，每一个使用 `Summer2024!` 的用户都有同样的哈希，所以破解一个就破解了几千个。即使加了盐，SHA-256 也是被设计得很快的，而一块现代 GPU 每秒能计算数十亿次 SHA-256 哈希，所以一次[暴力破解](https://en.wikipedia.org/wiki/Brute-force_attack)字典攻击一个晚上就能攻破很大一部分人类选择的密码。

问题在于，密码是由人选择的低熵秘密。防御不能依赖于秘密难以猜测；它必须让每一次猜测都代价高昂，并确保任何一次猜测都不会对不止一个账户有帮助。

## 背景与制约因素

- **泄露会发生。** SQL 注入、泄漏的备份、内部人员访问以及配置错误的副本都会暴露表。要为哈希列有朝一日会被公开做好准备。
- **人类的密码是可猜测的。** 字典、泄漏的密码列表和变形规则覆盖了人们所选择的大部分内容。
- **攻击者拥有并行的硬件。** GPU 和定制芯片让廉价、快速的哈希函数变得很容易被大规模攻击。
- **登录必须保持足够快。** 每一次登录都会运行一次哈希。四分之一秒是可以接受的；十秒则不行，而在一个未经身份验证的端点上进行代价高昂的哈希是一个拒绝服务的攻击面。
- **硬件每年都在变快。** 一个在 2015 年足够的代价在今天就很弱了，所以参数必须可以在不强制重置密码的情况下进行调整。
- **加密是可逆的。** 任何可以被解密的东西，都可以被连同数据一起窃取了密钥的人解密。

## 解决方案

用一个专门的密码哈希函数对每一个密码进行哈希，为每一个密码使用一个新的随机盐，并以一种自描述的格式存储结果。

- **盐。** 一个[盐](https://en.wikipedia.org/wiki/Salt_(cryptography))是为每一个密码生成、并存储在哈希旁边的一个随机值（16 字节就足够了）。它不是秘密。它的作用是让相同的密码产生不同的哈希，并让预先计算的表变得无用，使攻击者必须单独地攻击每一个账户。
- **慢速的、内存困难的函数。** 在可用的地方使用 Argon2id（RFC 9106），使用 scrypt（RFC 7914）作为一个强有力的替代，为了遗留兼容性使用 bcrypt，或者在只允许经过 FIPS 验证的原语的地方使用带有高迭代次数的 PBKDF2（RFC 8018）。这些函数接受一个可调的工作因子，而 Argon2id 和 scrypt 还需要一个可配置数量的内存，这削弱了 GPU 和 ASIC 攻击。
- **自描述的存储。** 把算法、参数、盐和哈希一起存储在一个字符串中，例如采用 PHC 字符串格式（`$argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>`）。这让你以后可以提高参数，同时仍然能够验证旧的哈希。
- **在登录时重新哈希。** 当一个用户用一个使用了过时参数的哈希成功登录时，你会在内存中短暂地拥有明文；用当前的参数计算并存储一个新的哈希。
- **可选的胡椒。** 一个[胡椒](https://en.wikipedia.org/wiki/Pepper_(cryptography))（pepper）是一个保存在数据库之外（在一个秘密管理器或一个硬件安全模块中）的秘密密钥，在哈希之前或之后通过 HMAC 应用。这样，一次只涉及数据库的泄漏不会产出任何可以破解的东西。

参与者有**密码哈希器**（函数及其参数）、**凭据存储**（每个用户一行，带有编码后的哈希）、**验证器**（重新计算并以常量时间进行比较的登录代码），以及**策略**（当前的目标参数和重新哈希规则）。

## 结构

```mermaid
flowchart LR
    subgraph Registration
        P1[password] --> H1[scrypt or Argon2id]
        S1[random 16-byte salt] --> H1
        H1 --> E1["$scrypt$ln=17,r=8,p=1$salt$hash"]
        E1 --> DB[(users.password_hash)]
    end
    subgraph Login
        P2[submitted password] --> H2[same function, stored salt and params]
        DB --> H2
        H2 --> C{constant-time equal?}
        C -->|yes, params outdated| R[rehash with current params]
        C -->|yes| OK[authenticated]
        C -->|no| NO[reject]
    end
```

在注册时，一个新的盐和当前的参数产生一个哈希，而编码后的字符串被写入数据库。在登录时，验证器解析存储的字符串，在提交的密码上用存储的盐和参数重新运行同一个函数，并以常量时间比较输出。如果匹配成功，而存储的参数低于当前的策略，它就会当场升级这个哈希。

## 示例

Node.js 在 `node:crypto` 中提供了 scrypt，所以这个示例不需要任何依赖。它遵循 OWASP Password Storage Cheat Sheet 关于 scrypt 的指导（N = 2^17，r = 8，p = 1），每一次哈希大约需要 128 MiB 的内存，所以它把 `maxmem` 提高到了默认值之上。

```typescript
import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

interface ScryptParams { logN: number; r: number; p: number }

const CURRENT: ScryptParams = { logN: 17, r: 8, p: 1 };
const KEY_LENGTH = 32;
const SALT_LENGTH = 16;

function derive(password: string, salt: Buffer, params: ScryptParams): Promise<Buffer> {
  const options: ScryptOptions = {
    N: 2 ** params.logN,
    r: params.r,
    p: params.p,
    maxmem: 256 * 1024 * 1024, // must exceed 128 * N * r bytes
  };
  return new Promise((resolve, reject) => {
    scrypt(password.normalize("NFKC"), salt, KEY_LENGTH, options, (err, key) =>
      err ? reject(err) : resolve(key),
    );
  });
}

function encode(params: ScryptParams, salt: Buffer, hash: Buffer): string {
  return `$scrypt$ln=${params.logN},r=${params.r},p=${params.p}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

function decode(stored: string): { params: ScryptParams; salt: Buffer; hash: Buffer } | null {
  const m = /^\$scrypt\$ln=(\d+),r=(\d+),p=(\d+)\$([A-Za-z0-9+/=]+)\$([A-Za-z0-9+/=]+)$/.exec(stored);
  if (!m) return null;
  return {
    params: { logN: Number(m[1]), r: Number(m[2]), p: Number(m[3]) },
    salt: Buffer.from(m[4], "base64"),
    hash: Buffer.from(m[5], "base64"),
  };
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  return encode(CURRENT, salt, await derive(password, salt, CURRENT));
}

export async function verifyPassword(
  password: string,
  stored: string,
): Promise<{ valid: boolean; upgradedHash?: string }> {
  const parsed = decode(stored);
  if (!parsed) return { valid: false };
  const candidate = await derive(password, parsed.salt, parsed.params);
  const valid = candidate.length === parsed.hash.length && timingSafeEqual(candidate, parsed.hash);
  if (!valid) return { valid: false };

  const outdated =
    parsed.params.logN < CURRENT.logN || parsed.params.r !== CURRENT.r || parsed.params.p !== CURRENT.p;
  return outdated ? { valid: true, upgradedHash: await hashPassword(password) } : { valid: true };
}
```

登录服务这样使用它。注意当电子邮件未知时的虚拟验证，使响应时间不会透露哪些电子邮件有账户，以及长度上限，它限制了一个攻击者在每一个请求上能够强加的工作量。

```typescript
interface UserRow { id: string; email: string; passwordHash: string }

declare const db: {
  findUserByEmail(email: string): Promise<UserRow | undefined>;
  updatePasswordHash(userId: string, hash: string): Promise<void>;
};

const MAX_PASSWORD_LENGTH = 256;
const DUMMY_HASH = await hashPassword(randomBytes(16).toString("hex"));

export async function register(email: string, password: string): Promise<string> {
  if (password.length < 12 || password.length > MAX_PASSWORD_LENGTH) {
    throw new Error("Password must be 12 to 256 characters");
  }
  return hashPassword(password); // persist this string, never the password
}

export async function login(email: string, password: string): Promise<string | null> {
  if (password.length > MAX_PASSWORD_LENGTH) return null;
  const user = await db.findUserByEmail(email.trim().toLowerCase());
  const result = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !result.valid) return null;

  if (result.upgradedHash) await db.updatePasswordHash(user.id, result.upgradedHash);
  return user.id;
}
```

这里有三个选择是有意的。密码在哈希之前进行了 Unicode 规范化，使在不同键盘上输入的同一个密码产生相同的哈希。比较在一次长度检查之后使用 `timingSafeEqual`，因为这个函数在长度不相等时会抛出异常。而 `verifyPassword` 返回一个升级后的哈希，而不是写入它，让哈希模块远离数据库方面的关注点，并易于测试。

## 何时使用

- 每当你的系统存储一个由人选择或记忆的秘密时：账户密码、被用作密码的 PIN、口令短语。
- [多因素认证](../多因素认证/)的恢复代码和备份代码，它们足够短，值得以同样的方式进行保护。
- 在从一个遗留方案（未加盐的 MD5 或 SHA-1，或者可逆加密）迁移时，作为目标格式。
- 当你必须从一个口令短语派生出一个加密密钥时，把同样的函数用作 KDF。

## 何时不使用

- 对于高熵的随机凭据，例如 [API 密钥](../api-密钥/)或会话令牌。一次单一的 SHA-256 就足够了，因为它们无法被猜出，而一个慢速哈希只会给每一个请求增加延迟。
- 当你需要取回原始值时，例如一个你的服务必须向一个服务器出示的数据库密码。那是[密钥管理](../密钥管理/)或[信封加密](../信封加密/)的工作，而不是哈希的工作。
- 当你可以通过单点登录把登录委托给一个身份提供者，或者通过使用通行密钥来完全避免存储密码时。最安全的密码数据库就是你没有的那一个。
- 对于一般的数据完整性或校验和，在那里像 SHA-256 这样的快速哈希才是正确的工具。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 一张泄漏的表不会直接透露任何密码 | 每一次登录都要耗费几十到几百毫秒的 CPU 以及真实的内存 |
| 盐迫使攻击按账户进行，并挫败彩虹表 | 在一个公共端点上进行代价高昂的哈希可能会被滥用来进行拒绝服务 |
| 可调的代价通过登录时重新哈希跟上硬件的步伐 | 弱密码仍然会被有针对性的猜测攻破，只是更慢 |
| 自描述的格式允许逐步的算法迁移 | 从不登录的用户会一直保留旧的、更弱的哈希，直到被强制重置 |
| 被充分理解，在每一种语言中都有成熟的库支持 | 参数的选择需要在你的生产硬件上进行基准测试 |

核心矛盾在于你强加给攻击者的代价与你在每一次合法登录上付出的代价之间。你用 CPU 时间和内存换取安全，而你是在那些还必须在负载下保持响应的服务器上换取它的。通常的解决办法是对你的硬件进行基准测试，选择能让单次验证保持在大约四分之一秒以下的最高参数，用[限流](../限流/)保护登录端点，并每一两年重新审视一次这些数字。

## 实现要点

- **使用一个库或平台。** 不要发明一个诸如把 `sha256(salt + password)` 重复几次之类的构造。使用来自一个有人维护的实现的 Argon2id、scrypt、bcrypt 或 PBKDF2。
- **了解 bcrypt 的局限。** bcrypt 只使用输入的前 72 个字节。要么把密码限制在 72 个字节之内，要么谨慎地进行预哈希（带有一个胡椒的 HMAC，编码为 base64），因为原始的二进制预哈希可能包含空字节，而有些实现会在空字节处截断。
- **不要等待就升级遗留哈希。** 包裹旧的哈希：现在就为每一个用户存储 `scrypt(md5_hash)`，把这一行标记为已包裹，并在下一次登录时用一个直接的哈希替换它。这会立即消除暴露。
- **让胡椒远离数据库。** 如果你使用了一个胡椒，就把它保存在一个秘密管理器或硬件安全模块中，并规划如何轮换它，因为轮换需要一次重置或者一个带版本的胡椒。
- **在事件循环之外进行哈希。** 在 Node.js 中，异步的 `scrypt` 运行在 libuv 线程池上；为并发登录设定线程池的大小（`UV_THREADPOOL_SIZE`）。
- **永远不要记录密码。** 把它们从请求日志、错误报告和分析中剥离出去，包括失败的尝试，它们常常包含一个被输入到用户名字段中的密码。
- **对照已泄露的密码进行检查。** NIST SP 800-63B 建议在注册和更改时拒绝在已知泄露语料库中找到的密码。
- **用低参数进行测试。** 注入参数，使单元测试以一个极小的代价运行，同时用一个集成测试锁定生产环境的值。

## 已知应用

- Unix 系统从 20 世纪 70 年代末就开始存储加盐的密码哈希；现代 Linux 发行版在 `/etc/shadow` 中使用 yescrypt 或基于 SHA-512 的 crypt。
- Django 默认使用带有 SHA-256 的 PBKDF2，并支持 Argon2 和 bcrypt，在设置变化时会在登录时升级哈希。
- Spring Security 的 `DelegatingPasswordEncoder` 存储一个算法标识符前缀，使应用程序可以在编码器之间迁移。
- Argon2 在 2015 年赢得了密码哈希竞赛，现在已在 RFC 9106 中被标准化。
- 由 OpenBSD 在 1999 年引入的 bcrypt，仍然是许多框架中的默认选择，包括 Ruby on Rails 的 `has_secure_password`。

## 相关模式

- [多因素认证](../多因素认证/)：添加了一个被盗或被破解的密码无法提供的因素。
- [API 密钥](../api-密钥/)：高熵的机器凭据，用一个快速哈希而不是慢速哈希来存储。
- [密钥管理](../密钥管理/)：胡椒以及你的服务必须读回的秘密的正确归宿。
- [信封加密](../信封加密/)：可逆的对应物，用于你以后必须解密的数据；密码绝不应当被加密而不是被哈希。
- [限流](../限流/)：限制在线猜测，以及攻击者能够迫使你花费的 CPU。
- [纵深防御](../纵深防御/)：哈希限制了一次泄露的损害；它并不能阻止泄露。
- [默认安全](../默认安全/)：开箱即可正确地对密码进行哈希的框架，让每一个团队不必独自去把它做对。

## 参考文献与延伸阅读

- OWASP Cheat Sheet Series，“Password Storage Cheat Sheet”。<https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html>
- National Institute of Standards and Technology，*Digital Identity Guidelines: Authentication and Authenticator Management*，NIST SP 800-63B-4，2025 年。<https://doi.org/10.6028/NIST.SP.800-63B-4>
- Robert Morris 和 Ken Thompson，“Password Security: A Case History”，*Communications of the ACM* 22(11)，1979 年。
- Niels Provos 和 David Mazières，“A Future-Adaptable Password Scheme”，USENIX Annual Technical Conference，1999 年。<https://www.usenix.org/legacy/events/usenix99/provos/provos.pdf>
- A. Biryukov、D. Dinu、D. Khovratovich 和 S. Josefsson，“Argon2 Memory-Hard Function for Password Hashing and Proof-of-Work Applications”，RFC 9106，IETF，2021 年。<https://www.rfc-editor.org/rfc/rfc9106>
- C. Percival 和 S. Josefsson，“The scrypt Password-Based Key Derivation Function”，RFC 7914，IETF，2016 年。<https://www.rfc-editor.org/rfc/rfc7914>
- K. Moriarty、B. Kaliski 和 A. Rusch，“PKCS #5: Password-Based Cryptography Specification Version 2.1”，RFC 8018，IETF，2017 年。<https://www.rfc-editor.org/rfc/rfc8018>
- Password Hashing Competition。<https://www.password-hashing.net/>
- Node.js 文档，“Crypto”。<https://nodejs.org/api/crypto.html>
- Wikipedia，“Salt (cryptography)”。<https://en.wikipedia.org/wiki/Salt_(cryptography)>
