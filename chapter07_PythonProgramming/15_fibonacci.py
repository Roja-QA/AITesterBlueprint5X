n = int(input())

# Print the first n Fibonacci terms separated by spaces
n1, n2 = 0, 1
for i in range(n):
    print(n1, end=" ")
    sum=n1+n2
    n1=n2
    n2=sum

print()
###
# n = int(input())

# Print the first n Fibonacci terms separated by spaces
#a = 0
#b = 1

#for i in range(n):
    #print(a, end=" ")

    # Calculate the next Fibonacci number
   # c = a + b

    # Update the previous two numbers
    #a = b
   # b = c###