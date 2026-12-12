# Physics Labs × Machine Learning — Upper Secondary School (Gy25)

![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white)
![Google Colab](https://img.shields.io/badge/Google%20Colab-F9AB00?style=flat-square&logo=googlecolab&logoColor=white)
![NumPy](https://img.shields.io/badge/NumPy-013243?style=flat-square&logo=numpy&logoColor=white)
![Level](https://img.shields.io/badge/Level-Upper%20secondary%20(Physics%201)-2a74b8?style=flat-square)
![three.js](https://img.shields.io/badge/three.js-Interactive%203D-000000?style=flat-square&logo=threedotjs&logoColor=white)

Physics labs I use in my teaching at Swedish upper secondary schools (gymnasium).

**🧊 New: physics × machine learning × real-world AI, in interactive 3D.** Students measure something simple, fit a model to their own data and learn the core ideas of machine learning. Each ML lab ends in an interactive 3D summary that shows every result from the notebook as a 3D model you can rotate, and follows the same idea out into the world. Click a banner to open it.

<p><a href="https://gabrieldanho9988-sys.github.io/Physics-Labs-Upper-Secondary/ml-labb-1-pi-3d/?lang=en"><img src="assets/showcase/ml-lab-1-pi-to-self-driving-cars.png" width="100%" alt="ML lab 1 in interactive 3D, from π to self-driving cars. Step 1, physics: eight objects roll exactly one turn, so the circumference is three diameters and a bit. Step 2, machine learning: a loss bowl and gradient descent; k = 3.145 ± 0.007, with π inside the uncertainty. Step 3, self-driving cars: wheel odometry, where using k instead of π makes a car drift 1.2 m per km."></a></p>

<p><a href="https://gabrieldanho9988-sys.github.io/Physics-Labs-Upper-Secondary/ml-labb-3-tyngdkraft-fjaderkraft-3d/?lang=en"><img src="assets/showcase/ml-lab-3-springs-to-healthcare-ai.png" width="100%" alt="ML lab 3 in interactive 3D, from springs and free fall to healthcare AI. Step 1, physics: a motion sensor measures free fall (g = 9.81 m/s²) and an oscillating spring. Step 2, AI equation discovery: an algorithm finds a ≈ −93.5x − 0.28v and 62 g that nobody weighed. Step 3, healthcare: ultrasound measures tissue stiffness and watches detect falls."></a></p>

The repository has two parts:

1. **🤖 ML labs:** Python/Google Colab labs in which students take their own measurements and let the computer fit a model to them, learning the core ideas of machine learning through physics.
2. **🔌 Örebro University collaboration:** labs carried out with my students in Örebro University's physics facilities, together with Prof. Emeritus Dag Stranneby.

> 🇸🇪 The student materials are written in Swedish for Swedish students.

---

## 🤖 ML labs: machine learning through physics (Physics 1)

Students measure, build a model and let the computer estimate its parameters, which is the same idea as training a machine-learning model. Physics concepts (model, accuracy, precision, measurement uncertainty) are linked directly to machine-learning concepts (loss, training, training and test data).

| Lab | Physics | Mathematics and ML | Material |
|---|---|---|---|
| **ML-labb 1 – Hur exakt är π?** *(How accurate is π?)* | circumference and diameter; accuracy, precision and measurement uncertainty | the model *C = k·d*, loss function, searching for the minimum, least squares, residuals | [Notebook](ML-labb-1_Hur-exakt-ar-pi/ML-labb-1_Hur-exakt-ar-pi.ipynb) · [Student guide (PDF)](ML-labb-1_Hur-exakt-ar-pi/ML-labb-1_Elevinstruktion.pdf) · [Open in Colab](https://colab.research.google.com/github/gabrieldanho9988-sys/Physics-Labs-Upper-Secondary/blob/main/ML-labb-1_Hur-exakt-ar-pi/ML-labb-1_Hur-exakt-ar-pi.ipynb) · **[🧊 3D summary](https://gabrieldanho9988-sys.github.io/Physics-Labs-Upper-Secondary/ml-labb-1-pi-3d/)** |
| **ML-labb 3 – Tyngdkraft, fjäderkraft och parameterskattning** *(Gravity, spring force and parameter estimation)* | free fall (*g*) and spring constant (*k*), measured with a motion sensor | linear and quadratic fitting, mean squared error, loss curve, data cleaning, training vs. test data | [Notebook](ML-labb-3_Tyngdkraft-och-fjaderkraft/ML-labb-3_Tyngdkraft-och-fjaderkraft.ipynb) · [Student guide (PDF)](ML-labb-3_Tyngdkraft-och-fjaderkraft/ML-labb-3_Instruktion.pdf) · [Open in Colab](https://colab.research.google.com/github/gabrieldanho9988-sys/Physics-Labs-Upper-Secondary/blob/main/ML-labb-3_Tyngdkraft-och-fjaderkraft/ML-labb-3_Tyngdkraft-och-fjaderkraft.ipynb) · **[🧊 3D summary](https://gabrieldanho9988-sys.github.io/Physics-Labs-Upper-Secondary/ml-labb-3-tyngdkraft-fjaderkraft-3d/)** |

The labs are a selection from a series in which each physics topic ends with an ML lab.

### 🧊 Interactive 3D summaries
Each lab has an interactive 3D summary that shows the notebook's results as 3D models you can rotate, connects the lab to a real application and discusses how AI can deepen our understanding of the physics. The pages are in Swedish, while the application and AI sections are always in English; the whole page is in English with the **EN** button.

- **[ML-labb 1 in 3D: from π to self-driving cars](https://gabrieldanho9988-sys.github.io/Physics-Labs-Upper-Secondary/ml-labb-1-pi-3d/)**: every object rolls exactly one turn, so its track is its circumference (three diameters and a little more); least squares as a balance where each object weighs *d*²; the loss valley that becomes a bowl with gradient descent; and wheel odometry, where a self-driving car counts wheel turns (*s* = *N*·π·*d*) and calibrates its wheel circumference with the same least-squares formula as the lab.
- **[ML-labb 3 in 3D: from springs and free fall to healthcare](https://gabrieldanho9988-sys.github.io/Physics-Labs-Upper-Secondary/ml-labb-3-tyngdkraft-fjaderkraft-3d/)**: the ball over the ultrasound motion sensor; three independent estimates of *g* (slope, parabola and energy); training and testing on the spring; the oscillation as a shrinking spiral; ultrasound elastography, where tissue stiffness plays the role of the spring constant, and fall detection with accelerometers; and an equation-discovery algorithm (SINDy) that finds Newton's second law for the spring from the position data alone and reveals the mass of the hanger that nobody weighed.

**Inside the machines.** Each application section also opens with an isometric cutaway, drawn with the [Anatomy](https://github.com/wheresryan22/anatomy) skill, that shows where the lab's result is used inside a real machine. All three move and use the group's own numbers: a wheel-speed sensor on a rolling road counts the teeth of a toothed ring, and the car turns the count into distance with π or with the group's *k* (lab 1); an ultrasound probe sends a shear wave across a block of liver tissue, and the scanner turns its speed into stiffness, also for tissue as stiff as the group's spring; and a watch is drop-tested beside the sensor inside it, a mass on a spring that reads 1 g in the hand, about 0 g in free fall and a jolt at the impact (lab 3).

The notebooks also contain extra 3D figures (marked 🧊) that run in Colab, and they are saved with all outputs, so every graph is visible before anything is run. The last cell of each notebook creates a link to the 3D summary with the students' own results. Source: [ML-labs_3D_source](./ML-labs_3D_source/).

### How to run the labs
1. Click **Open in Colab** and choose *File → Save a copy in Drive*.
2. Run the cells from top to bottom. Students only change values marked `ÄNDRA HÄR` (“change here”) or in the form fields.
3. No sensor for lab 3? Tick the `anvand_exempeldata` boxes to use the built-in example data.

The notebooks are saved already run with the example data, so all graphs and 3D figures show as soon as they open; the students' own data replaces them when they run the cells. The code uses Python with NumPy, pandas, Matplotlib, SciPy and Plotly, so nothing needs to be installed in Colab. Both notebooks have been tested end to end.

---

## 🔌 Örebro University collaboration (2018–2019)

During the 2018–2019 school year, **several lab sessions** were held with my students in Örebro University's physics facilities, in collaboration with **Prof. Emeritus Dag Stranneby**.

**My role** (Gabriel Danho, upper secondary teacher in physics and mathematics):
- bringing my students to Örebro University's physics labs
- guiding and supervising the students throughout the lab sessions
- adapting the teaching to upper secondary level
- adding illustrations of the lab equipment to the lab document so students could follow it more easily

### Featured lab: Resistors and Ohm's Law (Physics 1)

📄 **[Read the lab document (PDF)](./Lab_Resistors_Ohms_Law_Physics1.pdf)**

🧊 **[Open the interactive 3D version](https://gabrieldanho9988-sys.github.io/Physics-Labs-Upper-Secondary/resistors-ohms-law-3d/)**: the same lab with the same text, but every figure is a 3D model that you can rotate, and moving dots show the current. It runs in the browser on computers and phones.

🛠️ **[LaTeX source](./Lab_Resistors_Ohms_Law_Physics1_source/)**: every figure is drawn in code (TikZ/CircuiTikZ). The 3D version has [its own source](./Lab_Resistors_Ohms_Law_Physics1_3D_source/).

> **Lab author:** Prof. Emeritus Dag Stranneby (Örebro University, Department of Science and Technology), Professor of Electronics Production and Director of Campus Alfred Nobel in Karlskoga.
> **Revised layout, new illustrations and interactive 3D version (version 2, November 2026):** Gabriel Danho, published with Prof. Stranneby's approval.

Topics covered in this lab:
- measuring resistance with a multimeter
- series and parallel connections of resistors
- verifying Ohm's law (*V = IR*)
- components that do *not* obey Ohm's law (LEDs)
- mathematical modelling: *R = ρL/A*

This is **one of several labs** from the collaboration. Other labs covered mechanical forces, electric circuits and resistance, interference and resonance, and Boolean functions.

---

## 🎯 Relevance to the Gy25 curriculum
This material directly supports the new Gy25 curriculum, particularly:
- **FYSK** (Fysik) and **FYSF** (Fysik – fördjupning)
- **NATS** (Naturvetenskaplig specialisering)
- **LLEG_NATA_A** and **LLEG_NATA_B** (Naturvetenskaplig spets A och B)
- **ARTI** (Artificiell intelligens), through the ML labs

## 📚 Coming soon
More lab material from my teaching will be added to this repository.

## 📜 License & attribution
The Ohm's law lab is the work of Prof. Emeritus Dag Stranneby, shared here with attribution for educational and portfolio purposes. The ML labs (folders `ML-labb-1…` and `ML-labb-3…`) and their 3D summaries (`ML-labs_3D_source`) are written by Gabriel Danho.

---

**Gabriel Danho** · Licensed upper secondary teacher in physics, mathematics and AI · M.Sc. student in AI & Automation · [GitHub profile](https://github.com/gabrieldanho9988-sys)
