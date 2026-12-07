=== COURSEHUB COURSE v1 ===
title: Intro to Python for Data Work
subtitle: Read, clean and summarise a small table of data with a few lines of Python.
code: IP
author: Written with an AI assistant
reward: A new notebook and a good coffee | Marks the first time I analysed data on my own.
pass: 70

=== SECTION: Variables and data types ===

=== LESSON ===
type: reading
title: What a variable is
lede: A variable is a name attached to a value, so you can use the value again without retyping it.
source: Python Tutorial, section 3 | https://docs.python.org/3/tutorial/introduction.html
links:
- [The official Python tutorial](https://docs.python.org/3/tutorial/) | docs
---
## Names and values

In Python you create a variable by assigning to it:

```python
price = 4.5
quantity = 12
total = price * quantity
print(total)  # 54.0
```

The name on the left is the **variable**. The value on the right is what it holds. Python works out the type itself: `4.5` is a `float`, `12` is an `int`.

| Type | Example | Used for |
| --- | --- | --- |
| int | `12` | counting |
| float | `4.5` | measuring |
| str | `"cafe"` | text |

**Key result.** Assigning with `=` never compares anything: it attaches a name to a value. To compare, use `==`.

For a formula such as the mean, $\bar{x} = \frac{1}{n}\sum_{i=1}^{n} x_i$, the code is `sum(xs) / len(xs)`.

=== LESSON ===
type: check
title: Check: variables and types
---
### Question
What does `total = price * quantity` do when price is 4.5 and quantity is 12?
- [ ] It tests whether total equals 54.0
- [x] It stores 54.0 under the name total
- [ ] It prints 54.0 to the screen
- [ ] It raises an error because the types differ
Explanation: Assignment attaches the name total to the product. Nothing is printed, and an int and a float multiply without error.

### Question
Which of these is a str?
- [ ] 12
- [ ] 4.5
- [x] "12"
Explanation: Quotation marks make the value text, even if it looks like a number.

=== LESSON ===
type: exercise
title: Price list
goal: Write a short program that totals a small price list and prints the average price.
steps:
- Create three variables named apples, bread and milk with the prices 2.5, 1.2 and 0.9.
- Compute their total and store it in a variable named total.
- Compute the average price and print it rounded to two decimals.
hints:
- round(value, 2) rounds to two decimals.
---
Use only what this section taught. Write the code in any Python environment and run it.

=== ANSWER KEY ===
```python
apples, bread, milk = 2.5, 1.2, 0.9
total = apples + bread + milk
print(round(total / 3, 2))  # 1.53
```

The total is 4.6, and 4.6 / 3 is 1.5333..., which rounds to 1.53.

=== END ===
