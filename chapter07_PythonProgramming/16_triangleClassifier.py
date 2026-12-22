a, b, c = map(int, input().split())
if a <= 0 or b <= 0 or c <= 0:
    print("not a valid triangle")
elif  a+b<=c or b+c<=a or c+a<=b:
    print("not a valid triangle")  
elif a==b and b==c:
    print("equilateral triangle")
elif a==b or b==c or c==a:
    print("isosceles triangle")
else:
    print("scalene triangle")