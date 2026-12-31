import sys,math
num=int(sys.stdin.readline())
is_prime=True
if num<=1:
    print("NO")
else:
    for i in range(2,num):
        if num%i==0:
            is_prime=False
            break
    if is_prime:
        print("YES")
    else:
        print("NO")
       