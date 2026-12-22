import sys
tokens = sys.stdin.read().split()
n = int(tokens[0])
arr = [int(x) for x in tokens[1:1 + n]]
max_val=arr[0]
for i in range(1,n):
    if arr[i]>max_val:
        max_val=arr[i]
print(max_val)