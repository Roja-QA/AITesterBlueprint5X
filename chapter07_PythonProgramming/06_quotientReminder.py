num1=int(input("enter your first number: "))
num2=int(input("enter your second number: "))

#using general operations
print("the quotient of two numbers is:",num1//num2)
print("the reminder of two numbers is:",num1%num2)

#using divmode function
result=divmod(num1,num2)
print("the quotient and remainder of two numbers are:",result)