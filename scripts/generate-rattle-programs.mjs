import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const PROG_DIR = path.join(ROOT, 'rattle-programs', 'programs');
const CALC_DIR = path.join(ROOT, 'rattle-programs', 'calculator');

fs.mkdirSync(PROG_DIR, { recursive: true });
fs.mkdirSync(CALC_DIR, { recursive: true });

// 11 Native Rattle Calculator Operation Templates
// Each uses genuine Rattle (.rt) syntax. Parameter placeholders {{A}} and {{B}} are substituted
// before invoking the real Rattle compiler on the backend.
const calculatorOps = [
  {
    id: 'add',
    name: 'Addition',
    symbol: '+',
    arity: 2,
    dialect: 'Plain Rattle (Contracted)',
    template: `// Native Rattle Calculator: Addition
// Requires non-overflowing bounds proved at compile time in AnTT.
#![targets("x86_64-linux")]

#[total]
pub fn calc_add(a: i64, b: i64) -> i64
    requires { (a +ℤ b ≤ℤ pos 9223372036854775807) × (neg 9223372036854775808 ≤ℤ a +ℤ b) }
    ensures { result ≡ a +ℤ b }
{
    a + b
}

#[unconfined]
fn main() {
    let a: i64 = {{A}};
    let b: i64 = {{B}};
    println!("{}", calc_add(a, b));
}
`
  },
  {
    id: 'sub',
    name: 'Subtraction',
    symbol: '−',
    arity: 2,
    dialect: 'Plain Rattle (Contracted)',
    template: `// Native Rattle Calculator: Subtraction
#![targets("x86_64-linux")]

#[total]
pub fn calc_sub(a: i64, b: i64) -> i64
    requires { (a -ℤ b ≤ℤ pos 9223372036854775807) × (neg 9223372036854775808 ≤ℤ a -ℤ b) }
    ensures { result ≡ a -ℤ b }
{
    a - b
}

#[unconfined]
fn main() {
    let a: i64 = {{A}};
    let b: i64 = {{B}};
    println!("{}", calc_sub(a, b));
}
`
  },
  {
    id: 'mul',
    name: 'Multiplication',
    symbol: '×',
    arity: 2,
    dialect: 'Plain Rattle (Contracted)',
    template: `// Native Rattle Calculator: Multiplication
#![targets("x86_64-linux")]

#[total]
pub fn calc_mul(a: i64, b: i64) -> i64
    requires { (a *ℤ b ≤ℤ pos 9223372036854775807) × (neg 9223372036854775808 ≤ℤ a *ℤ b) }
    ensures { result ≡ a *ℤ b }
{
    a * b
}

#[unconfined]
fn main() {
    let a: i64 = {{A}};
    let b: i64 = {{B}};
    println!("{}", calc_mul(a, b));
}
`
  },
  {
    id: 'div',
    name: 'Division',
    symbol: '÷',
    arity: 2,
    dialect: 'Plain Rattle (Contracted)',
    template: `// Native Rattle Calculator: Checked Integer Division
// In Plain Rattle, division requires a compile-time proof that divisor != 0 and no i64::MIN / -1 overflow.
#![targets("x86_64-linux")]

#[total]
pub fn calc_div(a: i64, b: i64) -> i64
    requires { (b ≢ pos 0) × ¬((a ≡ neg 9223372036854775808) × (b ≡ neg 1)) }
{
    a / b
}

#[unconfined]
fn main() {
    let a: i64 = {{A}};
    let b: i64 = {{B}};
    if b == 0 {
        println!("Error: division by zero");
    } else {
        println!("{}", calc_div(a, b));
    }
}
`
  },
  {
    id: 'mod',
    name: 'Modulus',
    symbol: '%',
    arity: 2,
    dialect: 'Plain Rattle (Contracted)',
    template: `// Native Rattle Calculator: Modulus
#![targets("x86_64-linux")]

#[total]
pub fn calc_mod(a: i64, b: i64) -> i64
    requires { (b ≢ pos 0) × ¬((a ≡ neg 9223372036854775808) × (b ≡ neg 1)) }
{
    a % b
}

#[unconfined]
fn main() {
    let a: i64 = {{A}};
    let b: i64 = {{B}};
    if b == 0 {
        println!("Error: modulus by zero");
    } else {
        println!("{}", calc_mod(a, b));
    }
}
`
  },
  {
    id: 'pct',
    name: 'Percentage',
    symbol: '% of',
    arity: 2,
    dialect: 'Rust Dialect (#![dialect(Rust)])',
    template: `// Native Rattle Calculator: Percentage (a% of b)
#![dialect(Rust)]

fn calc_percentage(percent: f64, base: f64) -> f64 {
    (percent / 100.0) * base
}

fn main() {
    let a: f64 = {{A}} as f64;
    let b: f64 = {{B}} as f64;
    println!("{}", calc_percentage(a, b));
}
`
  },
  {
    id: 'square',
    name: 'Square',
    symbol: 'x²',
    arity: 1,
    dialect: 'Plain Rattle (Contracted)',
    template: `// Native Rattle Calculator: Square
#![targets("x86_64-linux")]

#[total]
pub fn calc_square(a: i64) -> i64
    requires { (a *ℤ a ≤ℤ pos 9223372036854775807) }
    ensures { result ≡ a *ℤ a }
{
    a * a
}

#[unconfined]
fn main() {
    let a: i64 = {{A}};
    println!("{}", calc_square(a));
}
`
  },
  {
    id: 'sqrt',
    name: 'Square Root',
    symbol: '√x',
    arity: 1,
    dialect: 'Rust Dialect (#![dialect(Rust)])',
    template: `// Native Rattle Calculator: Square Root
// In Plain Rattle, f64::sqrt requires non-negative non-NaN proof; Rust dialect permits checked runtime check.
#![dialect(Rust)]

fn main() {
    let a: f64 = {{A}} as f64;
    if a < 0.0 {
        println!("Error: square root of negative number");
    } else {
        println!("{}", a.sqrt());
    }
}
`
  },
  {
    id: 'pow',
    name: 'Power',
    symbol: 'xʸ',
    arity: 2,
    dialect: 'Rust Dialect (#![dialect(Rust)])',
    template: `// Native Rattle Calculator: Integer Exponentiation (a^b)
#![dialect(Rust)]

fn calc_pow(mut base: i64, mut exp: u32) -> i64 {
    let mut result: i64 = 1;
    while exp > 0 {
        if exp % 2 == 1 {
            result *= base;
        }
        base *= base;
        exp /= 2;
    }
    result
}

fn main() {
    let a: i64 = {{A}};
    let b: i64 = {{B}};
    if b < 0 {
        println!("Error: negative exponent not supported for integer pow");
    } else {
        println!("{}", calc_pow(a, b as u32));
    }
}
`
  },
  {
    id: 'fact',
    name: 'Factorial',
    symbol: 'n!',
    arity: 1,
    dialect: 'Rust Dialect (#![dialect(Rust)])',
    template: `// Native Rattle Calculator: Factorial (0 <= n <= 20 for u64)
#![dialect(Rust)]

fn calc_factorial(n: u64) -> u64 {
    let mut acc: u64 = 1;
    let mut i: u64 = 2;
    while i <= n {
        acc *= i;
        i += 1;
    }
    acc
}

fn main() {
    let n: i64 = {{A}};
    if n < 0 || n > 20 {
        println!("Error: factorial domain for u64 is 0..=20");
    } else {
        println!("{}", calc_factorial(n as u64));
    }
}
`
  },
  {
    id: 'abs',
    name: 'Absolute Value',
    symbol: '|x|',
    arity: 1,
    dialect: 'Plain Rattle (Contracted)',
    template: `// Native Rattle Calculator: Absolute Value
#![targets("x86_64-linux")]

#[total]
pub fn calc_abs(a: i64) -> i64
    requires { a ≢ neg 9223372036854775808 }
    ensures { pos 0 ≤ℤ result }
{
    if a < 0 { -a } else { a }
}

#[unconfined]
fn main() {
    let a: i64 = {{A}};
    println!("{}", calc_abs(a));
}
`
  }
];

for (const op of calculatorOps) {
  fs.writeFileSync(path.join(CALC_DIR, `${op.id}.rt`), op.template, 'utf8');
}

// 72 Native Rattle Programs across 6 Categories
const programs = [
  // BASIC (1-14)
  {
    id: 1, slug: '01_hello_world', title: 'Hello World', category: 'Basic', difficulty: 'Beginner',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Prints a greeting to stdout using Rattle standard library I/O (modeled on official tests/programs/hello).',
    expectedOutput: 'Hello, Rattle! Write code. Prove correctness.',
    inputs: [],
    explanation: 'Uses `#![dialect(Rust)]` so `main` is unconfined by default and can perform stdout I/O without an explicit IO contract.',
    code: `#![dialect(Rust)]

use std::io::{self, Write};

fn main() -> io::Result<()> {
    let text = "Hello, Rattle! Write code. Prove correctness.\\n";
    io::stdout().write_all(text.as_bytes())?;
    Ok(())
}
`
  },
  {
    id: 2, slug: '02_addition', title: 'Addition', category: 'Basic', difficulty: 'Beginner',
    dialect: 'Plain Rattle', verifiable: true,
    description: 'Adds two unsigned integers with an AnTT contract proving no overflow occurs.',
    expectedOutput: 'Sum: 57',
    inputs: [{ name: 'a', default: '25' }, { name: 'b', default: '32' }],
    explanation: 'In Plain Rattle, `+` generates a proof obligation that the sum fits in `u64`. The `requires` clause lets callers discharge it.',
    code: `#![targets("x86_64-linux")]

#[total]
pub fn add(a: u64, b: u64) -> u64
    requires { a + b < 18446744073709551616 }
    ensures { result ≡ a + b }
{
    a + b
}

#[unconfined]
fn main() {
    let s = add(25, 32);
    println!("Sum: {}", s);
}
`
  },
  {
    id: 3, slug: '03_subtraction', title: 'Subtraction', category: 'Basic', difficulty: 'Beginner',
    dialect: 'Plain Rattle', verifiable: true,
    description: 'Subtracts two unsigned integers with a compile-time underflow precondition.',
    expectedOutput: 'Difference: 18',
    inputs: [{ name: 'a', default: '50' }, { name: 'b', default: '32' }],
    explanation: 'Plain Rattle forbids unsigned underflow; `requires { b ≤ a }` guarantees `a - b` is well-defined.',
    code: `#![targets("x86_64-linux")]

#[total]
pub fn sub(a: u64, b: u64) -> u64
    requires { b ≤ a }
    ensures { result + b ≡ a }
{
    a - b
}

#[unconfined]
fn main() {
    println!("Difference: {}", sub(50, 32));
}
`
  },
  {
    id: 4, slug: '04_multiplication', title: 'Multiplication', category: 'Basic', difficulty: 'Beginner',
    dialect: 'Plain Rattle', verifiable: true,
    description: 'Multiplies two bounded `u32` values into a `u64` without overflow.',
    expectedOutput: 'Product: 144',
    inputs: [{ name: 'a', default: '12' }, { name: 'b', default: '12' }],
    explanation: 'Widening `u32` operands to `u64` guarantees their product fits without overflow for all possible `u32` inputs.',
    code: `#![targets("x86_64-linux")]

#[total]
pub fn mul_wide(a: u32, b: u32) -> u64
    ensures { result ≡ a * b }
{
    (a as u64) * (b as u64)
}

#[unconfined]
fn main() {
    println!("Product: {}", mul_wide(12, 12));
}
`
  },
  {
    id: 5, slug: '05_division', title: 'Division', category: 'Basic', difficulty: 'Beginner',
    dialect: 'Plain Rattle', verifiable: true,
    description: 'Performs verified division with a non-zero divisor precondition.',
    expectedOutput: 'Quotient: 7',
    inputs: [{ name: 'a', default: '56' }, { name: 'b', default: '8' }],
    explanation: 'In Plain Rattle, `/` requires a proof that the divisor is non-zero (`b > 0`), eliminating division-by-zero traps statically.',
    code: `#![targets("x86_64-linux")]

#[total]
pub fn safe_div(a: u64, b: u64) -> u64
    requires { b > 0 }
    ensures { result ≡ a / b }
{
    a / b
}

#[unconfined]
fn main() {
    println!("Quotient: {}", safe_div(56, 8));
}
`
  },
  {
    id: 6, slug: '06_modulus', title: 'Modulus', category: 'Basic', difficulty: 'Beginner',
    dialect: 'Plain Rattle', verifiable: true,
    description: 'Computes the remainder of integer division with a proved upper bound.',
    expectedOutput: 'Remainder: 5',
    inputs: [{ name: 'a', default: '29' }, { name: 'b', default: '8' }],
    explanation: 'The `ensures` clause states both exact remainder equivalence and that `result < b`.',
    code: `#![targets("x86_64-linux")]

#[total]
pub fn safe_mod(a: u64, b: u64) -> u64
    requires { b > 0 }
    ensures { (result ≡ a % b) × (result < b) }
{
    a % b
}

#[unconfined]
fn main() {
    println!("Remainder: {}", safe_mod(29, 8));
}
`
  },
  {
    id: 7, slug: '07_even_or_odd', title: 'Even or Odd', category: 'Basic', difficulty: 'Beginner',
    dialect: 'Plain Rattle', verifiable: true,
    description: 'Classifies a natural number as even or odd with a boolean specification.',
    expectedOutput: '42 is Even',
    inputs: [{ name: 'n', default: '42' }],
    explanation: 'In AnTT clauses, `bool` values are compared with `eqb` or `≡ true`.',
    code: `#![targets("x86_64-linux")]

#[total]
pub fn is_even(n: u64) -> bool
    ensures { result ≡ eqb (n % 2) 0 }
{
    n % 2 == 0
}

#[unconfined]
fn main() {
    let n: u64 = 42;
    if is_even(n) {
        println!("{} is Even", n);
    } else {
        println!("{} is Odd", n);
    }
}
`
  },
  {
    id: 8, slug: '08_positive_or_negative', title: 'Positive or Negative', category: 'Basic', difficulty: 'Beginner',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Determines whether a signed 64-bit integer is positive, negative, or zero.',
    expectedOutput: '-19 is Negative',
    inputs: [{ name: 'n', default: '-19' }],
    explanation: 'Uses pattern matching with `cmp` ordering on signed integers.',
    code: `#![dialect(Rust)]

fn classify_sign(n: i64) -> &'static str {
    if n > 0 {
        "Positive"
    } else if n < 0 {
        "Negative"
    } else {
        "Zero"
    }
}

fn main() {
    let n: i64 = -19;
    println!("{} is {}", n, classify_sign(n));
}
`
  },
  {
    id: 9, slug: '09_largest_of_two', title: 'Largest of Two Numbers', category: 'Basic', difficulty: 'Beginner',
    dialect: 'Plain Rattle', verifiable: true,
    description: 'Returns the maximum of two numbers with an AnTT postcondition.',
    expectedOutput: 'Largest: 89',
    inputs: [{ name: 'x', default: '44' }, { name: 'y', default: '89' }],
    explanation: 'Modeled directly after the `max` function in Anthropic Rattle `docs/GUIDE.md`.',
    code: `#![targets("x86_64-linux")]

#[total]
pub fn max_two(x: u64, y: u64) -> u64
    ensures { (x ≤ result) × (y ≤ result) × ((result ≡ x) ⊎ (result ≡ y)) }
{
    if x < y { y } else { x }
}

#[unconfined]
fn main() {
    println!("Largest: {}", max_two(44, 89));
}
`
  },
  {
    id: 10, slug: '10_largest_of_three', title: 'Largest of Three Numbers', category: 'Basic', difficulty: 'Beginner',
    dialect: 'Plain Rattle', verifiable: true,
    description: 'Finds the largest among three numbers and proves it dominates all three inputs.',
    expectedOutput: 'Largest of (14, 93, 61): 93',
    inputs: [{ name: 'a', default: '14' }, { name: 'b', default: '93' }, { name: 'c', default: '61' }],
    explanation: 'Composes pairwise comparisons while preserving total termination (`#[total]`).',
    code: `#![targets("x86_64-linux")]

#[total]
pub fn max_three(a: u64, b: u64, c: u64) -> u64
    ensures { (a ≤ result) × (b ≤ result) × (c ≤ result) }
{
    let ab = if a >= b { a } else { b };
    if ab >= c { ab } else { c }
}

#[unconfined]
fn main() {
    println!("Largest of (14, 93, 61): {}", max_three(14, 93, 61));
}
`
  },
  {
    id: 11, slug: '11_smallest_of_three', title: 'Smallest of Three Numbers', category: 'Basic', difficulty: 'Beginner',
    dialect: 'Plain Rattle', verifiable: true,
    description: 'Finds the minimum of three numbers with a proved lower-bound contract.',
    expectedOutput: 'Smallest of (14, 93, 61): 14',
    inputs: [{ name: 'a', default: '14' }, { name: 'b', default: '93' }, { name: 'c', default: '61' }],
    explanation: 'Guarantees `result ≤ a`, `result ≤ b`, and `result ≤ c` in AnTT.',
    code: `#![targets("x86_64-linux")]

#[total]
pub fn min_three(a: u64, b: u64, c: u64) -> u64
    ensures { (result ≤ a) × (result ≤ b) × (result ≤ c) }
{
    let ab = if a <= b { a } else { b };
    if ab <= c { ab } else { c }
}

#[unconfined]
fn main() {
    println!("Smallest of (14, 93, 61): {}", min_three(14, 93, 61));
}
`
  },
  {
    id: 12, slug: '12_swap_temp', title: 'Swap Using Temporary Variable', category: 'Basic', difficulty: 'Beginner',
    dialect: 'Plain Rattle', verifiable: true,
    description: 'Swaps two mutable references using a temporary binding and proves post-borrow values.',
    expectedOutput: 'Before: a=10, b=20 | After: a=20, b=10',
    inputs: [{ name: 'a', default: '10' }, { name: 'b', default: '20' }],
    explanation: 'Uses Rattle `.old` and `.new` prophecy notation on `&mut` references to prove values were exchanged.',
    code: `#![targets("x86_64-linux")]

#[total]
pub fn swap_temp(a: &mut u64, b: &mut u64)
    ensures { (a.new ≡ b.old) × (b.new ≡ a.old) }
{
    let tmp = *a;
    *a = *b;
    *b = tmp;
}

#[unconfined]
fn main() {
    let mut a: u64 = 10;
    let mut b: u64 = 20;
    print!("Before: a={}, b={} | ", a, b);
    swap_temp(&mut a, &mut b);
    println!("After: a={}, b={}", a, b);
}
`
  },
  {
    id: 13, slug: '13_swap_no_temp', title: 'Swap Without Temporary Variable', category: 'Basic', difficulty: 'Beginner',
    dialect: 'Plain Rattle', verifiable: true,
    description: 'Swaps two integers in-place using XOR without a temporary variable.',
    expectedOutput: 'Before: x=7, y=13 | After: x=13, y=7',
    inputs: [{ name: 'x', default: '7' }, { name: 'y', default: '13' }],
    explanation: 'XOR swap avoids arithmetic overflow obligations because bitwise XOR never overflows.',
    code: `#![targets("x86_64-linux")]

#[total]
pub fn swap_xor(x: &mut u64, y: &mut u64)
    ensures { (x.new ≡ y.old) × (y.new ≡ x.old) }
{
    *x = *x ^ *y;
    *y = *x ^ *y;
    *x = *x ^ *y;
}

#[unconfined]
fn main() {
    let mut x: u64 = 7;
    let mut y: u64 = 13;
    print!("Before: x={}, y={} | ", x, y);
    swap_xor(&mut x, &mut y);
    println!("After: x={}, y={}", x, y);
}
`
  },
  {
    id: 14, slug: '14_simple_calculator', title: 'Simple Calculator', category: 'Basic', difficulty: 'Beginner',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Dispatches arithmetic operations via an enum and exhaustive pattern matching.',
    expectedOutput: '15 + 4 = 19\n15 - 4 = 11\n15 * 4 = 60\n15 / 4 = 3',
    inputs: [{ name: 'a', default: '15' }, { name: 'b', default: '4' }],
    explanation: 'Models calculator operations cleanly as a Rattle enum with checked division handling.',
    code: `#![dialect(Rust)]

enum Op { Add, Sub, Mul, Div }

fn eval(a: i64, b: i64, op: Op) -> Option<i64> {
    match op {
        Op::Add => Some(a + b),
        Op::Sub => Some(a - b),
        Op::Mul => Some(a * b),
        Op::Div => if b == 0 { None } else { Some(a / b) },
    }
}

fn main() {
    let (a, b) = (15, 4);
    println!("{} + {} = {}", a, b, eval(a, b, Op::Add).unwrap());
    println!("{} - {} = {}", a, b, eval(a, b, Op::Sub).unwrap());
    println!("{} * {} = {}", a, b, eval(a, b, Op::Mul).unwrap());
    println!("{} / {} = {}", a, b, eval(a, b, Op::Div).unwrap());
}
`
  },

  // NUMBER PROGRAMS (15-29)
  {
    id: 15, slug: '15_factorial', title: 'Factorial', category: 'Number Programs', difficulty: 'Beginner',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Computes n! iteratively for unsigned 64-bit integers.',
    expectedOutput: '10! = 3628800',
    inputs: [{ name: 'n', default: '10' }],
    explanation: 'Iterative multiplication avoids recursion stack growth and checks overflow in Rust dialect.',
    code: `#![dialect(Rust)]

fn factorial(n: u64) -> u64 {
    let mut acc: u64 = 1;
    let mut i: u64 = 2;
    while i <= n {
        acc *= i;
        i += 1;
    }
    acc
}

fn main() {
    let n = 10;
    println!("{}! = {}", n, factorial(n));
}
`
  },
  {
    id: 16, slug: '16_fibonacci', title: 'Fibonacci', category: 'Number Programs', difficulty: 'Beginner',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Generates the first N Fibonacci numbers in O(n) time and O(1) space.',
    expectedOutput: 'fib(10) = 55',
    inputs: [{ name: 'n', default: '10' }],
    explanation: 'Uses a two-variable sliding window to compute Fibonacci numbers efficiently.',
    code: `#![dialect(Rust)]

fn fib(n: u32) -> u64 {
    let (mut a, mut b) = (0u64, 1u64);
    for _ in 0..n {
        let next = a + b;
        a = b;
        b = next;
    }
    a
}

fn main() {
    println!("fib(10) = {}", fib(10));
}
`
  },
  {
    id: 17, slug: '17_prime_checker', title: 'Prime Checker', category: 'Number Programs', difficulty: 'Beginner',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Checks primality using trial division up to sqrt(n).',
    expectedOutput: '97 is prime',
    inputs: [{ name: 'n', default: '97' }],
    explanation: 'Tests divisors `d` while `d * d <= n`, matching the style of official `prime_explorer`.',
    code: `#![dialect(Rust)]

fn is_prime(n: u64) -> bool {
    if n < 2 { return false; }
    let mut d = 2;
    while d * d <= n {
        if n % d == 0 { return false; }
        d += 1;
    }
    true
}

fn main() {
    let n = 97;
    println!("{} is {}", n, if is_prime(n) { "prime" } else { "composite" });
}
`
  },
  {
    id: 18, slug: '18_armstrong_number', title: 'Armstrong Number', category: 'Number Programs', difficulty: 'Beginner',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Checks if a number equals the sum of its digits raised to the power of digit count.',
    expectedOutput: '153 is an Armstrong number',
    inputs: [{ name: 'n', default: '153' }],
    explanation: 'Counts digits first, then sums `digit^count` using integer exponentiation.',
    code: `#![dialect(Rust)]

fn is_armstrong(n: u64) -> bool {
    let mut digits = 0u32;
    let mut t = n;
    while t > 0 { digits += 1; t /= 10; }
    if digits == 0 { return n == 0; }
    let mut sum = 0u64;
    let mut x = n;
    while x > 0 {
        let d = x % 10;
        let mut p = 1u64;
        for _ in 0..digits { p *= d; }
        sum += p;
        x /= 10;
    }
    sum == n
}

fn main() {
    let n = 153;
    println!("{} is {}Armstrong number", n, if is_armstrong(n) { "an " } else { "not an " });
}
`
  },
  {
    id: 19, slug: '19_palindrome', title: 'Palindrome Number', category: 'Number Programs', difficulty: 'Beginner',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Checks whether a non-negative integer reads the same forwards and backwards.',
    expectedOutput: '12321 is a palindrome',
    inputs: [{ name: 'n', default: '12321' }],
    explanation: 'Reverses the decimal digits arithmetically and compares against the original value.',
    code: `#![dialect(Rust)]

fn is_palindrome(n: u64) -> bool {
    let mut orig = n;
    let mut rev = 0u64;
    while orig > 0 {
        rev = rev * 10 + (orig % 10);
        orig /= 10;
    }
    rev == n
}

fn main() {
    let n = 12321;
    println!("{} is {}a palindrome", n, if is_palindrome(n) { "" } else { "not " });
}
`
  },
  {
    id: 20, slug: '20_reverse_number', title: 'Reverse Number', category: 'Number Programs', difficulty: 'Beginner',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Reverses the decimal digits of an integer.',
    expectedOutput: 'Reverse of 98765 is 56789',
    inputs: [{ name: 'n', default: '98765' }],
    explanation: 'Extracts the lowest digit via `% 10` and shifts the accumulator left by `* 10`.',
    code: `#![dialect(Rust)]

fn reverse_num(mut n: u64) -> u64 {
    let mut rev = 0u64;
    while n > 0 {
        rev = rev * 10 + (n % 10);
        n /= 10;
    }
    rev
}

fn main() {
    let n = 98765;
    println!("Reverse of {} is {}", n, reverse_num(n));
}
`
  },
  {
    id: 21, slug: '21_sum_of_digits', title: 'Sum of Digits', category: 'Number Programs', difficulty: 'Beginner',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Computes the sum of all decimal digits in a positive integer.',
    expectedOutput: 'Sum of digits of 48291 is 24',
    inputs: [{ name: 'n', default: '48291' }],
    explanation: 'Accumulates `n % 10` until `n` reaches zero.',
    code: `#![dialect(Rust)]

fn sum_digits(mut n: u64) -> u64 {
    let mut total = 0u64;
    while n > 0 {
        total += n % 10;
        n /= 10;
    }
    total
}

fn main() {
    let n = 48291;
    println!("Sum of digits of {} is {}", n, sum_digits(n));
}
`
  },
  {
    id: 22, slug: '22_count_digits', title: 'Count Digits', category: 'Number Programs', difficulty: 'Beginner',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Counts the number of decimal digits in an integer (including 0 -> 1).',
    expectedOutput: 'Digit count of 1048576 is 7',
    inputs: [{ name: 'n', default: '1048576' }],
    explanation: 'Handles the zero edge case explicitly before dividing repeatedly by 10.',
    code: `#![dialect(Rust)]

fn count_digits(mut n: u64) -> u32 {
    if n == 0 { return 1; }
    let mut count = 0u32;
    while n > 0 {
        count += 1;
        n /= 10;
    }
    count
}

fn main() {
    let n = 1048576;
    println!("Digit count of {} is {}", n, count_digits(n));
}
`
  },
  {
    id: 23, slug: '23_gcd', title: 'GCD (Euclidean Algorithm)', category: 'Number Programs', difficulty: 'Beginner',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Computes the greatest common divisor using Euclid algorithm.',
    expectedOutput: 'gcd(252, 105) = 21',
    inputs: [{ name: 'a', default: '252' }, { name: 'b', default: '105' }],
    explanation: 'Repeatedly replaces `(a, b)` with `(b, a % b)` until `b == 0`.',
    code: `#![dialect(Rust)]

fn gcd(mut a: u64, mut b: u64) -> u64 {
    while b != 0 {
        let r = a % b;
        a = b;
        b = r;
    }
    a
}

fn main() {
    println!("gcd(252, 105) = {}", gcd(252, 105));
}
`
  },
  {
    id: 24, slug: '24_lcm', title: 'LCM (Least Common Multiple)', category: 'Number Programs', difficulty: 'Beginner',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Computes the least common multiple via `(a / gcd(a, b)) * b`.',
    expectedOutput: 'lcm(21, 6) = 42',
    inputs: [{ name: 'a', default: '21' }, { name: 'b', default: '6' }],
    explanation: 'Dividing before multiplying reduces intermediate overflow risk.',
    code: `#![dialect(Rust)]

fn gcd(mut a: u64, mut b: u64) -> u64 {
    while b != 0 { let r = a % b; a = b; b = r; }
    a
}

fn lcm(a: u64, b: u64) -> u64 {
    if a == 0 || b == 0 { 0 } else { (a / gcd(a, b)) * b }
}

fn main() {
    println!("lcm(21, 6) = {}", lcm(21, 6));
}
`
  },
  {
    id: 25, slug: '25_perfect_number', title: 'Perfect Number', category: 'Number Programs', difficulty: 'Beginner',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Checks whether a number equals the sum of its proper positive divisors.',
    expectedOutput: '28 is a perfect number',
    inputs: [{ name: 'n', default: '28' }],
    explanation: 'Sums all proper divisors `1..n` and checks equality with `n` (inspired by `prime_explorer`).',
    code: `#![dialect(Rust)]

fn is_perfect(n: u64) -> bool {
    if n < 2 { return false; }
    let mut sum = 1u64;
    let mut d = 2u64;
    while d * d <= n {
        if n % d == 0 {
            sum += d;
            if d * d != n { sum += n / d; }
        }
        d += 1;
    }
    sum == n
}

fn main() {
    let n = 28;
    println!("{} is {}a perfect number", n, if is_perfect(n) { "" } else { "not " });
}
`
  },
  {
    id: 26, slug: '26_strong_number', title: 'Strong Number', category: 'Number Programs', difficulty: 'Beginner',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Checks if the sum of factorials of a number digits equals the number itself (e.g. 145).',
    expectedOutput: '145 is a strong number',
    inputs: [{ name: 'n', default: '145' }],
    explanation: '1! + 4! + 5! = 1 + 24 + 120 = 145.',
    code: `#![dialect(Rust)]

fn fact(d: u64) -> u64 {
    let mut f = 1u64;
    for i in 2..=d { f *= i; }
    f
}

fn is_strong(n: u64) -> bool {
    let mut x = n;
    let mut sum = 0u64;
    while x > 0 {
        sum += fact(x % 10);
        x /= 10;
    }
    sum == n && n > 0
}

fn main() {
    let n = 145;
    println!("{} is {}a strong number", n, if is_strong(n) { "" } else { "not " });
}
`
  },
  {
    id: 27, slug: '27_leap_year', title: 'Leap Year', category: 'Number Programs', difficulty: 'Beginner',
    dialect: 'Plain Rattle', verifiable: true,
    description: 'Determines whether a Gregorian calendar year is a leap year.',
    expectedOutput: '2024 is a leap year',
    inputs: [{ name: 'year', default: '2024' }],
    explanation: 'Total pure function with no overflow risk since modulo by constant non-zero divisors is always safe.',
    code: `#![targets("x86_64-linux")]

#[total]
pub fn is_leap_year(year: u32) -> bool {
    (year % 4 == 0 && year % 100 != 0) || (year % 400 == 0)
}

#[unconfined]
fn main() {
    let year = 2024;
    println!("{} is {}a leap year", year, if is_leap_year(year) { "" } else { "not " });
}
`
  },
  {
    id: 28, slug: '28_power', title: 'Power (Binary Exponentiation)', category: 'Number Programs', difficulty: 'Beginner',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Computes base^exp in O(log exp) multiplications using exponentiation by squaring.',
    expectedOutput: '2^16 = 65536',
    inputs: [{ name: 'base', default: '2' }, { name: 'exp', default: '16' }],
    explanation: 'Squares the base on each bit shift of the exponent.',
    code: `#![dialect(Rust)]

fn pow(mut base: u64, mut exp: u32) -> u64 {
    let mut acc = 1u64;
    while exp > 0 {
        if exp & 1 == 1 { acc *= base; }
        base *= base;
        exp >>= 1;
    }
    acc
}

fn main() {
    println!("2^16 = {}", pow(2, 16));
}
`
  },
  {
    id: 29, slug: '29_square_root', title: 'Integer Square Root', category: 'Number Programs', difficulty: 'Beginner',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Computes floor(sqrt(n)) using binary search without floating-point arithmetic.',
    expectedOutput: 'isqrt(1000) = 31',
    inputs: [{ name: 'n', default: '1000' }],
    explanation: 'Integer binary search is exact and avoids IEEE-754 NaN proof obligations.',
    code: `#![dialect(Rust)]

fn isqrt(n: u64) -> u64 {
    if n < 2 { return n; }
    let mut lo = 1u64;
    let mut hi = n / 2;
    let mut ans = 1u64;
    while lo <= hi {
        let mid = lo + (hi - lo) / 2;
        if mid <= n / mid {
            ans = mid;
            lo = mid + 1;
        } else {
            hi = mid - 1;
        }
    }
    ans
}

fn main() {
    println!("isqrt(1000) = {}", isqrt(1000));
}
`
  },

  // LOOPS (30-36)
  {
    id: 30, slug: '30_for_loop', title: 'For Loop', category: 'Loops', difficulty: 'Beginner',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Iterates over an inclusive range using a Rattle `for` loop.',
    expectedOutput: '1 2 3 4 5',
    inputs: [],
    explanation: 'Range-based `for` loops are also the easiest loops to prove in Plain Rattle.',
    code: `#![dialect(Rust)]

fn main() {
    for i in 1..=5 {
        print!("{} ", i);
    }
    println!();
}
`
  },
  {
    id: 31, slug: '31_while_loop', title: 'While Loop', category: 'Loops', difficulty: 'Beginner',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Counts down from 5 to 1 using a `while` loop.',
    expectedOutput: '5 4 3 2 1 Lift-off!',
    inputs: [],
    explanation: 'In Plain Rattle total code, `while` loops require a decreasing termination measure in `proofs/Invariants.antt`.',
    code: `#![dialect(Rust)]

fn main() {
    let mut n = 5;
    while n > 0 {
        print!("{} ", n);
        n -= 1;
    }
    println!("Lift-off!");
}
`
  },
  {
    id: 32, slug: '32_nested_loops', title: 'Nested Loops', category: 'Loops', difficulty: 'Beginner',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Prints a 3x3 coordinate grid using nested `for` loops.',
    expectedOutput: '(1,1) (1,2) (1,3)\n(2,1) (2,2) (2,3)\n(3,1) (3,2) (3,3)',
    inputs: [],
    explanation: 'Demonstrates outer and inner loop iteration variables.',
    code: `#![dialect(Rust)]

fn main() {
    for r in 1..=3 {
        for c in 1..=3 {
            print!("({},{}) ", r, c);
        }
        println!();
    }
}
`
  },
  {
    id: 33, slug: '33_multiplication_table', title: 'Multiplication Table', category: 'Loops', difficulty: 'Beginner',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Prints the multiplication table for a given integer.',
    expectedOutput: '7 x 1 = 7 ... 7 x 10 = 70',
    inputs: [{ name: 'n', default: '7' }],
    explanation: 'Formats aligned rows using `println!`.',
    code: `#![dialect(Rust)]

fn main() {
    let n = 7;
    for i in 1..=10 {
        println!("{} x {:>2} = {:>2}", n, i, n * i);
    }
}
`
  },
  {
    id: 34, slug: '34_sum_natural_numbers', title: 'Sum of Natural Numbers', category: 'Loops', difficulty: 'Beginner',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Sums 1..=N and verifies against Gauss closed-form formula N*(N+1)/2.',
    expectedOutput: 'Loop sum: 5050 | Formula: 5050',
    inputs: [{ name: 'n', default: '100' }],
    explanation: 'Compares iterative accumulation against the analytical formula.',
    code: `#![dialect(Rust)]

fn main() {
    let n: u64 = 100;
    let mut sum = 0u64;
    for i in 1..=n { sum += i; }
    let formula = n * (n + 1) / 2;
    println!("Loop sum: {} | Formula: {}", sum, formula);
}
`
  },
  {
    id: 35, slug: '35_number_patterns', title: 'Number Patterns', category: 'Loops', difficulty: 'Beginner',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Prints a right-angled triangle of sequential numbers.',
    expectedOutput: '1\n1 2\n1 2 3\n1 2 3 4\n1 2 3 4 5',
    inputs: [{ name: 'rows', default: '5' }],
    explanation: 'Each row `r` prints `1..=r`.',
    code: `#![dialect(Rust)]

fn main() {
    for row in 1..=5 {
        for col in 1..=row {
            print!("{} ", col);
        }
        println!();
    }
}
`
  },
  {
    id: 36, slug: '36_star_patterns', title: 'Star Patterns', category: 'Loops', difficulty: 'Beginner',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Prints a centered pyramid of asterisks.',
    expectedOutput: '    *\n   ***\n  *****\n *******\n*********',
    inputs: [{ name: 'rows', default: '5' }],
    explanation: 'Computes leading spaces `(rows - r)` and stars `(2 * r - 1)`.',
    code: `#![dialect(Rust)]

fn main() {
    let rows = 5;
    for r in 1..=rows {
        for _ in 0..(rows - r) { print!(" "); }
        for _ in 0..(2 * r - 1) { print!("*"); }
        println!();
    }
}
`
  },

  // ARRAYS (37-46)
  {
    id: 37, slug: '37_array_traversal', title: 'Array Traversal', category: 'Arrays', difficulty: 'Beginner',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Traverses a fixed-size stack array and prints each index and element.',
    expectedOutput: '[0]=10 [1]=20 [2]=30 [3]=40 [4]=50',
    inputs: [],
    explanation: 'Iterates over a `[i32; 5]` array using `.iter().enumerate()`.',
    code: `#![dialect(Rust)]

fn main() {
    let arr = [10, 20, 30, 40, 50];
    for (idx, val) in arr.iter().enumerate() {
        print!("[{}]={} ", idx, val);
    }
    println!();
}
`
  },
  {
    id: 38, slug: '38_array_sum', title: 'Array Sum', category: 'Arrays', difficulty: 'Beginner',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Computes the sum of all elements in a slice.',
    expectedOutput: 'Array sum: 150',
    inputs: [],
    explanation: 'Borrows the array as a slice `&[i64]` so the function works for any length.',
    code: `#![dialect(Rust)]

fn slice_sum(xs: &[i64]) -> i64 {
    let mut total = 0;
    for &x in xs { total += x; }
    total
}

fn main() {
    let arr = [10, 20, 30, 40, 50];
    println!("Array sum: {}", slice_sum(&arr));
}
`
  },
  {
    id: 39, slug: '39_largest_element', title: 'Largest Element', category: 'Arrays', difficulty: 'Beginner',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Finds the maximum element in a non-empty slice.',
    expectedOutput: 'Max element: 94',
    inputs: [],
    explanation: 'Returns `Option<i64>` to handle empty slices safely.',
    code: `#![dialect(Rust)]

fn max_elem(xs: &[i64]) -> Option<i64> {
    if xs.is_empty() { return None; }
    let mut best = xs[0];
    for &x in &xs[1..] {
        if x > best { best = x; }
    }
    Some(best)
}

fn main() {
    let arr = [12, 94, 33, 71, 8];
    println!("Max element: {}", max_elem(&arr).unwrap());
}
`
  },
  {
    id: 40, slug: '40_smallest_element', title: 'Smallest Element', category: 'Arrays', difficulty: 'Beginner',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Finds the minimum element in a slice.',
    expectedOutput: 'Min element: 8',
    inputs: [],
    explanation: 'Linear scan returning `Option<i64>`.',
    code: `#![dialect(Rust)]

fn min_elem(xs: &[i64]) -> Option<i64> {
    if xs.is_empty() { return None; }
    let mut best = xs[0];
    for &x in &xs[1..] {
        if x < best { best = x; }
    }
    Some(best)
}

fn main() {
    let arr = [12, 94, 33, 71, 8];
    println!("Min element: {}", min_elem(&arr).unwrap());
}
`
  },
  {
    id: 41, slug: '41_reverse_array', title: 'Reverse Array', category: 'Arrays', difficulty: 'Beginner',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Reverses a mutable slice in place using two converging indices.',
    expectedOutput: '[5, 4, 3, 2, 1]',
    inputs: [],
    explanation: 'Swaps `xs[lo]` and `xs[hi]` until `lo >= hi`.',
    code: `#![dialect(Rust)]

fn reverse_in_place(xs: &mut [i32]) {
    if xs.is_empty() { return; }
    let mut lo = 0;
    let mut hi = xs.len() - 1;
    while lo < hi {
        xs.swap(lo, hi);
        lo += 1;
        hi -= 1;
    }
}

fn main() {
    let mut arr = [1, 2, 3, 4, 5];
    reverse_in_place(&mut arr);
    println!("{:?}", arr);
}
`
  },
  {
    id: 42, slug: '42_linear_search', title: 'Linear Search', category: 'Arrays', difficulty: 'Intermediate',
    dialect: 'Plain Rattle', verifiable: true,
    description: 'Verified linear search returning the index of `key` or proving absence across the entire slice.',
    expectedOutput: 'Found 42 at index 3',
    inputs: [{ name: 'key', default: '42' }],
    explanation: 'Modeled directly on `find` from Anthropic `skills/rattle/SKILL.md` with `hit` and `miss` postconditions.',
    code: `#![targets("x86_64-linux")]

ghost { from native.List use get_elem? as item_at };

#[total]
pub fn linear_search(items: &[u32], key: u32) -> Option<usize>
    ensures hit { (i : ℕ) → result ≡ Some i → item_at items.now i ≡ Some key }
    ensures miss { result ≡ None → (i : ℕ) → item_at items.now i ≢ Some key }
{
    let mut i = 0;
    while i < items.len() {
        if items[i] == key {
            return Some(i);
        }
        i += 1;
    }
    None
}

#[unconfined]
fn main() {
    let data = [10u32, 25, 31, 42, 88];
    match linear_search(&data, 42) {
        Some(idx) => println!("Found 42 at index {}", idx),
        None => println!("Not found"),
    }
}
`
  },
  {
    id: 43, slug: '43_binary_search', title: 'Binary Search', category: 'Arrays', difficulty: 'Intermediate',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Searches a sorted slice in O(log n) time using overflow-safe midpoint calculation.',
    expectedOutput: 'Found 37 at index 4',
    inputs: [{ name: 'key', default: '37' }],
    explanation: 'Computes `mid = lo + (hi - lo) / 2` to prevent index addition overflow.',
    code: `#![dialect(Rust)]

fn binary_search(xs: &[i32], key: i32) -> Option<usize> {
    let mut lo = 0usize;
    let mut hi = xs.len();
    while lo < hi {
        let mid = lo + (hi - lo) / 2;
        if xs[mid] == key {
            return Some(mid);
        } else if xs[mid] < key {
            lo = mid + 1;
        } else {
            hi = mid;
        }
    }
    None
}

fn main() {
    let sorted = [3, 9, 14, 22, 37, 51, 88];
    match binary_search(&sorted, 37) {
        Some(i) => println!("Found 37 at index {}", i),
        None => println!("Not found"),
    }
}
`
  },
  {
    id: 44, slug: '44_bubble_sort', title: 'Bubble Sort', category: 'Arrays', difficulty: 'Intermediate',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Sorts a mutable slice in ascending order with early-exit optimization.',
    expectedOutput: '[1, 2, 5, 8, 9]',
    inputs: [],
    explanation: 'Adjacent out-of-order pairs are swapped until a full pass makes zero swaps.',
    code: `#![dialect(Rust)]

fn bubble_sort(xs: &mut [i32]) {
    let n = xs.len();
    for i in 0..n {
        let mut swapped = false;
        for j in 0..(n - 1 - i) {
            if xs[j] > xs[j + 1] {
                xs.swap(j, j + 1);
                swapped = true;
            }
        }
        if !swapped { break; }
    }
}

fn main() {
    let mut arr = [5, 1, 9, 2, 8];
    bubble_sort(&mut arr);
    println!("{:?}", arr);
}
`
  },
  {
    id: 45, slug: '45_selection_sort', title: 'Selection Sort', category: 'Arrays', difficulty: 'Intermediate',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Repeatedly selects the minimum element from the unsorted suffix and swaps it into place.',
    expectedOutput: '[4, 11, 17, 29, 63]',
    inputs: [],
    explanation: 'Performs at most `n - 1` swaps in total.',
    code: `#![dialect(Rust)]

fn selection_sort(xs: &mut [i32]) {
    let n = xs.len();
    for i in 0..n {
        let mut min_idx = i;
        for j in (i + 1)..n {
            if xs[j] < xs[min_idx] { min_idx = j; }
        }
        xs.swap(i, min_idx);
    }
}

fn main() {
    let mut arr = [29, 11, 63, 4, 17];
    selection_sort(&mut arr);
    println!("{:?}", arr);
}
`
  },
  {
    id: 46, slug: '46_insertion_sort', title: 'Insertion Sort', category: 'Arrays', difficulty: 'Intermediate',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Builds a sorted prefix one element at a time by shifting larger elements right.',
    expectedOutput: '[2, 5, 7, 12, 19]',
    inputs: [],
    explanation: 'Efficient on small or nearly sorted arrays with O(1) auxiliary space.',
    code: `#![dialect(Rust)]

fn insertion_sort(xs: &mut [i32]) {
    for i in 1..xs.len() {
        let mut j = i;
        while j > 0 && xs[j - 1] > xs[j] {
            xs.swap(j - 1, j);
            j -= 1;
        }
    }
}

fn main() {
    let mut arr = [12, 5, 19, 2, 7];
    insertion_sort(&mut arr);
    println!("{:?}", arr);
}
`
  },

  // DATA STRUCTURES (47-56)
  {
    id: 47, slug: '47_stack', title: 'Stack', category: 'Data Structures', difficulty: 'Intermediate',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Complete LIFO Stack backed by Rattle `Vec<i64>` with push, pop, peek, and len.',
    expectedOutput: 'Top: Some(30), Popped: Some(30), Len: 2',
    inputs: [],
    explanation: 'Encapsulates a `Vec<i64>` providing standard LIFO semantics.',
    code: `#![dialect(Rust)]

struct Stack { items: Vec<i64> }

impl Stack {
    fn new() -> Self { Stack { items: Vec::new() } }
    fn push(&mut self, v: i64) { self.items.push(v); }
    fn pop(&mut self) -> Option<i64> { self.items.pop() }
    fn peek(&self) -> Option<&i64> { self.items.last() }
    fn len(&self) -> usize { self.items.len() }
}

fn main() {
    let mut s = Stack::new();
    s.push(10); s.push(20); s.push(30);
    println!("Top: {:?}, Popped: {:?}, Len: {}", s.peek(), s.pop(), s.len());
}
`
  },
  {
    id: 48, slug: '48_stack_push', title: 'Stack Push', category: 'Data Structures', difficulty: 'Intermediate',
    dialect: 'Plain Rattle', verifiable: true,
    description: 'Contracted Stack push proving the new stack equals the old list with `value` appended.',
    expectedOutput: 'Pushed 10, 20, 30 -> len = 3',
    inputs: [],
    explanation: 'Uses `#[derive(Drop)]` and `Vec::push` contract semantics (`self.new ≡ self.old ++ [ value ]`).',
    code: `#![targets("x86_64-linux")]

#[derive(Drop)]
pub struct Stack {
    items: Vec<u64>,
}

impl Stack {
    #[total]
    pub fn new() -> Stack { Stack { items: Vec::new() } }

    #[total]
    pub fn push(&mut self, value: u64) {
        self.items.push(value);
    }

    #[total]
    pub fn len(&self) -> usize { self.items.len() }
}

#[unconfined]
fn main() {
    let mut s = Stack::new();
    s.push(10); s.push(20); s.push(30);
    println!("Pushed 10, 20, 30 -> len = {}", s.len());
}
`
  },
  {
    id: 49, slug: '49_stack_pop', title: 'Stack Pop', category: 'Data Structures', difficulty: 'Intermediate',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Demonstrates LIFO removal via `pop()` including empty-stack `None` handling.',
    expectedOutput: 'Pop: Some(99)\nPop: Some(42)\nPop: None',
    inputs: [],
    explanation: 'Returning `Option<i64>` avoids panicking on underflow.',
    code: `#![dialect(Rust)]

fn main() {
    let mut stack: Vec<i64> = vec![42, 99];
    println!("Pop: {:?}", stack.pop());
    println!("Pop: {:?}", stack.pop());
    println!("Pop: {:?}", stack.pop());
}
`
  },
  {
    id: 50, slug: '50_stack_peek', title: 'Stack Peek', category: 'Data Structures', difficulty: 'Intermediate',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Borrows the top element of a stack immutably without removing it.',
    expectedOutput: 'Peek: Some(77) | Size unchanged: 3',
    inputs: [],
    explanation: 'Shared borrowing `&self` guarantees `peek` cannot mutate stack contents.',
    code: `#![dialect(Rust)]

fn peek(stack: &[i64]) -> Option<&i64> {
    stack.last()
}

fn main() {
    let stack = vec![11, 44, 77];
    println!("Peek: {:?} | Size unchanged: {}", peek(&stack), stack.len());
}
`
  },
  {
    id: 51, slug: '51_queue', title: 'Queue', category: 'Data Structures', difficulty: 'Intermediate',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'FIFO Queue using `std::collections::VecDeque`.',
    expectedOutput: 'Dequeue: Some(1), Some(2), Front: Some(3)',
    inputs: [],
    explanation: '`VecDeque` is supported in Rattle standard library (`std::collections::VecDeque`).',
    code: `#![dialect(Rust)]

use std::collections::VecDeque;

fn main() {
    let mut q = VecDeque::new();
    q.push_back(1);
    q.push_back(2);
    q.push_back(3);
    println!("Dequeue: {:?}, {:?}, Front: {:?}", q.pop_front(), q.pop_front(), q.front());
}
`
  },
  {
    id: 52, slug: '52_circular_queue', title: 'Circular Queue', category: 'Data Structures', difficulty: 'Intermediate',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Fixed-capacity ring buffer queue using modular head/tail indices.',
    expectedOutput: 'Enqueued 10,20,30 -> Dequeued Some(10) -> Enqueued 40 -> Front Some(20)',
    inputs: [],
    explanation: 'Inspired by official `tests/first_programs/meter_ring_buffer`.',
    code: `#![dialect(Rust)]

struct RingQueue {
    buf: [i64; 4],
    head: usize,
    len: usize,
}

impl RingQueue {
    fn new() -> Self { RingQueue { buf: [0; 4], head: 0, len: 0 } }
    fn enqueue(&mut self, v: i64) -> bool {
        if self.len == self.buf.len() { return false; }
        let tail = (self.head + self.len) % self.buf.len();
        self.buf[tail] = v;
        self.len += 1;
        true
    }
    fn dequeue(&mut self) -> Option<i64> {
        if self.len == 0 { return None; }
        let v = self.buf[self.head];
        self.head = (self.head + 1) % self.buf.len();
        self.len -= 1;
        Some(v)
    }
    fn front(&self) -> Option<i64> {
        if self.len == 0 { None } else { Some(self.buf[self.head]) }
    }
}

fn main() {
    let mut rq = RingQueue::new();
    rq.enqueue(10); rq.enqueue(20); rq.enqueue(30);
    let first = rq.dequeue();
    rq.enqueue(40);
    println!("Dequeued {:?} -> Front {:?}", first, rq.front());
}
`
  },
  {
    id: 53, slug: '53_linked_list', title: 'Linked List', category: 'Data Structures', difficulty: 'Intermediate',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Singly linked list built with recursive `Option<Box<Node>>`.',
    expectedOutput: 'List: 30 -> 20 -> 10 -> Nil',
    inputs: [],
    explanation: 'Ownership of each `Box<Node>` ensures automatic deallocation with zero raw pointers.',
    code: `#![dialect(Rust)]

struct Node { val: i64, next: Option<Box<Node>> }

struct List { head: Option<Box<Node>> }

impl List {
    fn new() -> Self { List { head: None } }
    fn push_front(&mut self, val: i64) {
        let next = self.head.take();
        self.head = Some(Box::new(Node { val, next }));
    }
    fn print(&self) {
        let mut cur = self.head.as_deref();
        print!("List: ");
        while let Some(node) = cur {
            print!("{} -> ", node.val);
            cur = node.next.as_deref();
        }
        println!("Nil");
    }
}

fn main() {
    let mut list = List::new();
    list.push_front(10); list.push_front(20); list.push_front(30);
    list.print();
}
`
  },
  {
    id: 54, slug: '54_linked_list_insertion', title: 'Linked List Insertion', category: 'Data Structures', difficulty: 'Intermediate',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Inserts nodes at both head and tail of a singly linked list.',
    expectedOutput: '10 -> 20 -> 30 -> Nil',
    inputs: [],
    explanation: 'Traverses mutable references to find the tail `None` link for O(n) append.',
    code: `#![dialect(Rust)]

struct Node { val: i64, next: Option<Box<Node>> }

fn push_back(head: &mut Option<Box<Node>>, val: i64) {
    let mut cur = head;
    while let Some(node) = cur {
        cur = &mut node.next;
    }
    *cur = Some(Box::new(Node { val, next: None }));
}

fn main() {
    let mut head: Option<Box<Node>> = None;
    push_back(&mut head, 10);
    push_back(&mut head, 20);
    push_back(&mut head, 30);
    let mut cur = head.as_deref();
    while let Some(n) = cur { print!("{} -> ", n.val); cur = n.next.as_deref(); }
    println!("Nil");
}
`
  },
  {
    id: 55, slug: '55_linked_list_deletion', title: 'Linked List Deletion', category: 'Data Structures', difficulty: 'Intermediate',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Deletes the first node matching a target value by relinking ownership.',
    expectedOutput: 'After deleting 20: 10 -> 30 -> Nil',
    inputs: [{ name: 'target', default: '20' }],
    explanation: 'Uses `Option::take` to safely unlink and drop the matched `Box<Node>`.',
    code: `#![dialect(Rust)]

struct Node { val: i64, next: Option<Box<Node>> }

fn delete_first(head: &mut Option<Box<Node>>, target: i64) -> bool {
    let mut cur = head;
    while cur.is_some() {
        if cur.as_ref().unwrap().val == target {
            let removed = cur.take().unwrap();
            *cur = removed.next;
            return true;
        }
        cur = &mut cur.as_mut().unwrap().next;
    }
    false
}

fn main() {
    let mut head = Some(Box::new(Node {
        val: 10,
        next: Some(Box::new(Node {
            val: 20,
            next: Some(Box::new(Node { val: 30, next: None })),
        })),
    }));
    delete_first(&mut head, 20);
    print!("After deleting 20: ");
    let mut c = head.as_deref();
    while let Some(n) = c { print!("{} -> ", n.val); c = n.next.as_deref(); }
    println!("Nil");
}
`
  },
  {
    id: 56, slug: '56_linked_list_searching', title: 'Linked List Searching', category: 'Data Structures', difficulty: 'Intermediate',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Searches a singly linked list for a target key and returns its 0-based position.',
    expectedOutput: 'Found 30 at position 2',
    inputs: [{ name: 'target', default: '30' }],
    explanation: 'Immutably walks `Option<&Node>` links without taking ownership.',
    code: `#![dialect(Rust)]

struct Node { val: i64, next: Option<Box<Node>> }

fn search(head: &Option<Box<Node>>, target: i64) -> Option<usize> {
    let mut cur = head.as_deref();
    let mut idx = 0;
    while let Some(n) = cur {
        if n.val == target { return Some(idx); }
        cur = n.next.as_deref();
        idx += 1;
    }
    None
}

fn main() {
    let head = Some(Box::new(Node {
        val: 10,
        next: Some(Box::new(Node {
            val: 20,
            next: Some(Box::new(Node { val: 30, next: None })),
        })),
    }));
    println!("Found 30 at position {:?}", search(&head, 30));
}
`
  },

  // ADVANCED (57-72)
  {
    id: 57, slug: '57_structures', title: 'Structures & Linear Types', category: 'Advanced', difficulty: 'Intermediate',
    dialect: 'Plain Rattle', verifiable: true,
    description: 'Demonstrates Rattle structs, linear types by default, and `#[derive(Drop)]`.',
    expectedOutput: 'Point(3, 4) dist^2 = 25',
    inputs: [],
    explanation: 'In Plain Rattle, structs are linear unless they derive `Drop` or `Copy`.',
    code: `#![targets("x86_64-linux")]

#[derive(Copy, Clone)]
pub struct Point {
    pub x: u32,
    pub y: u32,
}

impl Point {
    #[total]
    pub fn dist_sq(&self) -> u64 {
        (self.x as u64) * (self.x as u64) + (self.y as u64) * (self.y as u64)
    }
}

#[unconfined]
fn main() {
    let p = Point { x: 3, y: 4 };
    println!("Point({}, {}) dist^2 = {}", p.x, p.y, p.dist_sq());
}
`
  },
  {
    id: 58, slug: '58_enums', title: 'Enums & Pattern Matching', category: 'Advanced', difficulty: 'Intermediate',
    dialect: 'Plain Rattle', verifiable: true,
    description: 'Algebraic data types with exhaustive matching in Plain Rattle.',
    expectedOutput: 'Rectangle area: 48',
    inputs: [],
    explanation: 'Deriving `Drop` allows enum values to go out of scope cleanly.',
    code: `#![targets("x86_64-linux")]

#[derive(Drop)]
pub enum Shape {
    Square(u32),
    Rect { w: u32, h: u32 },
}

#[total]
pub fn area(s: &Shape) -> u64 {
    match s {
        Shape::Square(a) => (*a as u64) * (*a as u64),
        Shape::Rect { w, h } => (*w as u64) * (*h as u64),
    }
}

#[unconfined]
fn main() {
    let r = Shape::Rect { w: 6, h: 8 };
    println!("Rectangle area: {}", area(&r));
}
`
  },
  {
    id: 59, slug: '59_functions', title: 'Total & Unconfined Functions', category: 'Advanced', difficulty: 'Intermediate',
    dialect: 'Plain Rattle', verifiable: true,
    description: 'Separates pure `#[total]` computation from `#[unconfined]` I/O entrypoints.',
    expectedOutput: 'clamp(150, 0, 100) = 100',
    inputs: [],
    explanation: 'Plain Rattle enforces that `#[total]` functions cannot perform I/O or panic.',
    code: `#![targets("x86_64-linux")]

#[total]
pub fn clamp(x: u64, lo: u64, hi: u64) -> u64
    requires { lo ≤ hi }
    ensures { (lo ≤ result) × (result ≤ hi) }
{
    if x < lo { lo } else if x > hi { hi } else { x }
}

#[unconfined]
fn main() {
    println!("clamp(150, 0, 100) = {}", clamp(150, 0, 100));
}
`
  },
  {
    id: 60, slug: '60_generics', title: 'Generics (Swift-style Representation)', category: 'Advanced', difficulty: 'Advanced',
    dialect: 'Plain Rattle', verifiable: true,
    description: 'Generic identity and pair swap functions verified once for all types `T`.',
    expectedOutput: 'Swapped pair: (99, 42)',
    inputs: [],
    explanation: 'Rattle verifies generic functions once per trait bound; monomorphization is an optional optimization.',
    code: `#![targets("x86_64-linux")]

#[total]
pub fn swap_pair<A, B>(pair: (A, B)) -> (B, A)
    ensures { (result.0 ≡ pair.1) × (result.1 ≡ pair.0) }
{
    (pair.1, pair.0)
}

#[unconfined]
fn main() {
    let p = swap_pair((42u64, 99u64));
    println!("Swapped pair: ({}, {})", p.0, p.1);
}
`
  },
  {
    id: 61, slug: '61_ownership', title: 'Ownership & Linear Consumption', category: 'Advanced', difficulty: 'Advanced',
    dialect: 'Plain Rattle', verifiable: true,
    description: 'Demonstrates a truly linear type (no `Drop`) that MUST be explicitly consumed.',
    expectedOutput: 'Linear ticket #7 redeemed',
    inputs: [],
    explanation: 'Without `#[derive(Drop)]`, forgetting to call `redeem(ticket)` is a compile-time error in Plain Rattle.',
    code: `#![targets("x86_64-linux")]

// Linear type: intentionally does NOT derive Drop or Copy!
pub struct Ticket {
    id: u64,
}

#[total]
pub fn issue(id: u64) -> Ticket { Ticket { id } }

#[total]
pub fn redeem(ticket: Ticket) -> u64
    ensures { result ≡ ticket.id }
{
    let Ticket { id } = ticket;
    id
}

#[unconfined]
fn main() {
    let t = issue(7);
    let id = redeem(t);
    println!("Linear ticket #{} redeemed", id);
}
`
  },
  {
    id: 62, slug: '62_borrowing', title: 'Borrowing & Prophecies (.old / .new)', category: 'Advanced', difficulty: 'Advanced',
    dialect: 'Plain Rattle', verifiable: true,
    description: 'Uses shared `&` (`.now`) and exclusive `&mut` (`.old`/`.new`) references with contracts.',
    expectedOutput: 'Counter: 10 -> 11',
    inputs: [],
    explanation: 'Rattle uses RustHornBelt-style prophecies so `&mut` contracts relate pre-call `.old` to post-borrow `.new`.',
    code: `#![targets("x86_64-linux")]

#[total]
pub fn read_val(x: &u64) -> u64
    ensures { result ≡ x.now }
{
    *x
}

#[total]
pub fn increment(x: &mut u64)
    requires { x.old < 18446744073709551615 }
    ensures { x.new ≡ x.old + 1 }
{
    *x = *x + 1;
}

#[unconfined]
fn main() {
    let mut counter: u64 = 10;
    let before = read_val(&counter);
    increment(&mut counter);
    println!("Counter: {} -> {}", before, counter);
}
`
  },
  {
    id: 63, slug: '63_error_handling', title: 'Error Handling with Result', category: 'Advanced', difficulty: 'Intermediate',
    dialect: 'Rust Dialect', verifiable: true,
    description: 'Propagates structured errors using `Result<T, E>` and the `?` operator.',
    expectedOutput: 'Ok(25) | Err(DivideByZero)',
    inputs: [],
    explanation: 'Avoids aborting panics by returning typed `Result` values.',
    code: `#![dialect(Rust)]

#[derive(Debug)]
enum MathError { DivideByZero }

fn checked_div(a: i64, b: i64) -> Result<i64, MathError> {
    if b == 0 { Err(MathError::DivideByZero) } else { Ok(a / b) }
}

fn main() {
    println!("{:?} | {:?}", checked_div(100, 4), checked_div(100, 0));
}
`
  },
  {
    id: 64, slug: '64_contracts', title: 'Type Invariants & Ghost Models', category: 'Advanced', difficulty: 'Advanced',
    dialect: 'Plain Rattle', verifiable: true,
    description: 'Defines a struct with a `ghost` invariant and `impl Model` (from official GUIDE.md).',
    expectedOutput: 'Even number: 4',
    inputs: [],
    explanation: 'Every value of `Even` is statically guaranteed to satisfy `n % 2 ≡ 0`; ghost fields are erased at runtime.',
    code: `#![targets("x86_64-linux")]

use std::marker::Model;

#[derive(Drop)]
pub struct Even {
    n: u8,
    ghost even: { n % 2 ≡ 0 },
}

impl Model for Even {
    ghost Value = { ℕ };
    ghost Even = { λ n. n };
}

impl Even {
    #[total]
    pub fn zero() -> Even
        ensures { result ≡ 0 }
    {
        Even { n: 0 }
    }

    #[total]
    pub fn add_two(self) -> Even
        requires { self < 254 }
        ensures { result ≡ self + 2 }
    {
        Even { n: self.n + 2 }
    }

    #[total]
    pub fn get(&self) -> u8
        ensures { result ≡ self.now }
    {
        self.n
    }
}

#[unconfined]
fn main() {
    let e = Even::zero().add_two().add_two();
    println!("Even number: {}", e.get());
}
`
  },
  {
    id: 65, slug: '65_requires', title: 'Preconditions (requires)', category: 'Advanced', difficulty: 'Advanced',
    dialect: 'Plain Rattle', verifiable: true,
    description: 'Demonstrates caller-proved preconditions using `requires { ... }`.',
    expectedOutput: 'Midpoint of (10, 20) = 15',
    inputs: [],
    explanation: 'Callers must discharge `lo ≤ hi` at compile time; no runtime branch is emitted.',
    code: `#![targets("x86_64-linux")]

#[total]
pub fn midpoint(lo: u64, hi: u64) -> u64
    requires { lo ≤ hi }
    ensures { (lo ≤ result) × (result ≤ hi) }
{
    lo + (hi - lo) / 2
}

#[unconfined]
fn main() {
    println!("Midpoint of (10, 20) = {}", midpoint(10, 20));
}
`
  },
  {
    id: 66, slug: '66_ensures', title: 'Postconditions (ensures)', category: 'Advanced', difficulty: 'Advanced',
    dialect: 'Plain Rattle', verifiable: true,
    description: 'Demonstrates multiple named `ensures` clauses on a total function.',
    expectedOutput: 'div_rem(17, 5) = (3, 2)',
    inputs: [],
    explanation: 'Named clauses (`quot`, `rem`, `euclid`) generate descriptive AnTT proof obligation names.',
    code: `#![targets("x86_64-linux")]

#[total]
pub fn div_rem(a: u64, b: u64) -> (u64, u64)
    requires { b > 0 }
    ensures quot { result.0 ≡ a / b }
    ensures rem { result.1 < b }
    ensures euclid { result.0 * b + result.1 ≡ a }
{
    (a / b, a % b)
}

#[unconfined]
fn main() {
    let (q, r) = div_rem(17, 5);
    println!("div_rem(17, 5) = ({}, {})", q, r);
}
`
  },
  {
    id: 67, slug: '67_mathematical_proofs', title: 'Inline Proof Assertions (prove!)', category: 'Advanced', difficulty: 'Advanced',
    dialect: 'Plain Rattle', verifiable: true,
    description: 'Uses `prove! { ... }` to factor a shared arithmetic lemma inside a function body.',
    expectedOutput: 'Half-sum(120, 200) = 160',
    inputs: [],
    explanation: 'Directly from `rattle/docs/GUIDE.md`: `prove!` adds a ghost goal named `prove` without emitting runtime code.',
    code: `#![targets("x86_64-linux")]

#[total]
pub fn average_u8(a: u8, b: u8) -> u8 {
    let (left, right) = (a / 2, b / 2);
    prove! { left + right < 256 };
    left + right
}

#[unconfined]
fn main() {
    println!("Half-sum(120, 200) = {}", average_u8(120, 200));
}
`
  },
  {
    id: 68, slug: '68_safe_array_access', title: 'Safe Array Access (Zero Bounds Check)', category: 'Advanced', difficulty: 'Advanced',
    dialect: 'Plain Rattle', verifiable: true,
    description: 'Indexes a slice without any runtime bounds check by proving `index < length slice.now`.',
    expectedOutput: 'slice[2] = 300',
    inputs: [],
    explanation: 'In Plain Rattle, `xs[i]` emits zero runtime bounds check because the caller proves `i < length xs.now`.',
    code: `#![targets("x86_64-linux")]

ghost { from native.List use get_elem? as item_at };

#[total]
pub fn checked_get(xs: &[u64], idx: usize) -> u64
    requires { idx < length xs.now }
    ensures { item_at xs.now idx ≡ Some result }
{
    xs[idx]
}

#[unconfined]
fn main() {
    let xs = [100u64, 200, 300, 400];
    println!("slice[2] = {}", checked_get(&xs, 2));
}
`
  },
  {
    id: 69, slug: '69_verified_sorting', title: 'Verified Sorting (2-Element & Slice)', category: 'Advanced', difficulty: 'Advanced',
    dialect: 'Plain Rattle', verifiable: true,
    description: 'Proves sortedness and permutation preservation for an in-place pair sort.',
    expectedOutput: 'Sorted pair: (12, 45)',
    inputs: [],
    explanation: 'Proves both order (`result.0 ≤ result.1`) and element conservation (`(a,b)` or `(b,a)`).',
    code: `#![targets("x86_64-linux")]

#[total]
pub fn sort_two(a: u64, b: u64) -> (u64, u64)
    ensures ordered { result.0 ≤ result.1 }
    ensures perm { ((result.0 ≡ a) × (result.1 ≡ b)) ⊎ ((result.0 ≡ b) × (result.1 ≡ a)) }
{
    if a <= b { (a, b) } else { (b, a) }
}

#[unconfined]
fn main() {
    let (x, y) = sort_two(45, 12);
    println!("Sorted pair: ({}, {})", x, y);
}
`
  },
  {
    id: 70, slug: '70_verified_searching', title: 'Verified Searching', category: 'Advanced', difficulty: 'Advanced',
    dialect: 'Plain Rattle', verifiable: true,
    description: 'Verified slice search with complete hit/miss AnTT postconditions.',
    expectedOutput: 'Search 7 -> Some(2)',
    inputs: [{ name: 'key', default: '7' }],
    explanation: 'Guarantees that `Some(i)` points to `key` and `None` implies no index holds `key`.',
    code: `#![targets("x86_64-linux")]

ghost { from native.List use get_elem? as item_at };

#[total]
pub fn verified_find(items: &[u64], key: u64) -> Option<usize>
    ensures hit { (i : ℕ) → result ≡ Some i → item_at items.now i ≡ Some key }
    ensures miss { result ≡ None → (i : ℕ) → item_at items.now i ≢ Some key }
{
    let mut i = 0;
    while i < items.len() {
        if items[i] == key { return Some(i); }
        i += 1;
    }
    None
}

#[unconfined]
fn main() {
    let arr = [3u64, 5, 7, 11];
    println!("Search 7 -> {:?}", verified_find(&arr, 7));
}
`
  },
  {
    id: 71, slug: '71_generic_stack', title: 'Generic Stack<T: Drop>', category: 'Advanced', difficulty: 'Advanced',
    dialect: 'Plain Rattle', verifiable: true,
    description: 'Generic LIFO stack demonstrating explicit `T: Drop` linear-type bounds in Plain Rattle.',
    expectedOutput: 'Popped: Some(300)',
    inputs: [],
    explanation: 'In Plain Rattle, generic parameters are linear by default; `T: Drop` allows dropping remaining items.',
    code: `#![targets("x86_64-linux")]

#[derive(Drop)]
pub struct GenericStack<T: Drop> {
    data: Vec<T>,
}

impl<T: Drop> GenericStack<T> {
    #[total]
    pub fn new() -> GenericStack<T> { GenericStack { data: Vec::new() } }

    #[total]
    pub fn push(&mut self, item: T) { self.data.push(item); }

    #[total]
    pub fn pop(&mut self) -> Option<T> { self.data.pop() }
}

#[unconfined]
fn main() {
    let mut s: GenericStack<u64> = GenericStack::new();
    s.push(100); s.push(200); s.push(300);
    println!("Popped: {:?}", s.pop());
}
`
  },
  {
    id: 72, slug: '72_generic_queue', title: 'Generic Queue<T: Drop>', category: 'Advanced', difficulty: 'Advanced',
    dialect: 'Plain Rattle', verifiable: true,
    description: 'Generic two-stack amortized O(1) FIFO queue in Plain Rattle with explicit `T: Drop` bound.',
    expectedOutput: 'Dequeued: Some(10), Some(20)',
    inputs: [],
    explanation: 'Uses an inbox and outbox `Vec<T>` for pure functional-style amortized O(1) enqueue/dequeue.',
    code: `#![targets("x86_64-linux")]

#[derive(Drop)]
pub struct GenericQueue<T: Drop> {
    inbox: Vec<T>,
    outbox: Vec<T>,
}

impl<T: Drop> GenericQueue<T> {
    #[total]
    pub fn new() -> GenericQueue<T> {
        GenericQueue { inbox: Vec::new(), outbox: Vec::new() }
    }

    #[total]
    pub fn enqueue(&mut self, item: T) {
        self.inbox.push(item);
    }

    pub fn dequeue(&mut self) -> Option<T> {
        if self.outbox.len() == 0 {
            while let Some(v) = self.inbox.pop() {
                self.outbox.push(v);
            }
        }
        self.outbox.pop()
    }
}

#[unconfined]
fn main() {
    let mut q: GenericQueue<u64> = GenericQueue::new();
    q.enqueue(10); q.enqueue(20); q.enqueue(30);
    println!("Dequeued: {:?}, {:?}", q.dequeue(), q.dequeue());
}
`
  }
];

for (const p of programs) {
  fs.writeFileSync(path.join(PROG_DIR, `${p.slug}.rt`), p.code, 'utf8');
}

const catalog = {
  generatedAt: new Date().toISOString(),
  totalPrograms: programs.length,
  totalCalculatorOps: calculatorOps.length,
  programs: programs.map(({ code, ...meta }) => ({
    ...meta,
    file: `rattle-programs/programs/${meta.slug}.rt`,
    code
  })),
  calculatorOps: calculatorOps.map(({ template, ...meta }) => ({
    ...meta,
    file: `rattle-programs/calculator/${meta.id}.rt`,
    template
  }))
};

fs.writeFileSync(path.join(ROOT, 'rattle-programs', 'catalog.json'), JSON.stringify(catalog, null, 2), 'utf8');
console.log(`Generated ${programs.length} Rattle programs and ${calculatorOps.length} calculator templates.`);
