import sys
tokens = sys.stdin.read().split()
n = int(tokens[0])
arr = [int(x) for x in tokens[1:1 + n]]
freq={}
for i in arr:
    if i in freq:
        freq[i]=freq[i]+1
    else:
        freq[i]=1
duplicates=[]
for key in freq:
    if freq[key]>1:
        #duplicates[key]=freq[key]
        duplicates.append(key)
#print (*duplicates)
if len(duplicates) == 0:
    print("No duplicates")
else:
    print(*duplicates)

