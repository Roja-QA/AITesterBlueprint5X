n = int(input())

# Print the first n Fibonacci terms separated by spaces
n1, n2 = 0, 1
for _ in range(n):
    print(n1, end=" ")
    sum=n1+n2
    n1=n2
    n2=sum

print()