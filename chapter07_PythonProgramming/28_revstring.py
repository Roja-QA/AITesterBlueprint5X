import sys
line = sys.stdin.readline().rstrip('\n').rstrip('\r')
# Write your solution here
result=""
for i in range(len(line)-1,-1,-1):
    result=result+line[i]
print(result)