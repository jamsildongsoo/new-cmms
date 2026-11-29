const age: number = 20;
const nextYearAge: number = age + 1;
console.log(nextYearAge);
if (age >= 18) {
    console.log("성인입니다");
} else {
    console.log("미성년자입니다");
}
const name: string = "민수";
console.log("안녕, " + name);
let score: number = 0;
score = score + 10;
score = score + 10;
console.log(score);
if (score >= 20) {
  console.log("통과");
} else {
  console.log("다시 도전");
}
for (let i = 0; i < 5; i = i + 1) {
  console.log(i);
}
function sayHello(person: string = "익명") {
  console.log("안녕, " + person);
}

sayHello("철수");
sayHello("영희");