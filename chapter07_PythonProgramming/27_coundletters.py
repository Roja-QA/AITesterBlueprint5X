s=input()  #aaabbc
if len(s)==0:
    print ("")  # empty input: nothing to print
else:
    result=""
    current=s[0]
    count=1
for i in range(1,len(s)):
        if s[i]==current:
            count=count+1
        else:
            result=result+current+str(count)
            current=s[i]
            count=1
result=result+current+str(count)
print(result)
