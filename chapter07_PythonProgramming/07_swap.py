'''
a=10;b=6
print(a,b)
b,a=a,b
print(a,b)
''' 

a,b=map(int,input("enter two numbers:").split())
print("before swapping:",a,b)  #10 25
# by using addtion and substraction
#a=a+b #35
#b=a-b  #10
#a=a-b   #25

# by using multiplication and division
#a=a*b  #250
#b=a//b  #25
#a=a//b  #10

# by using XOR operator
a=a^b   #01010   11001    10011
b=a^b   #10011   11001    01010 
a=a^b   #10011   01010    11001

print("after swapping:",a,b)


