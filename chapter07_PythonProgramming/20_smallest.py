import sys
tokens = sys.stdin.read().split()
n = int(tokens[0])
arr = [int(x) for x in tokens[1:1 + n]]
min_val=arr[0]
for i in range(1,n):
    if arr[i]<min_val:
        min_val=arr[i]
print(min_val)