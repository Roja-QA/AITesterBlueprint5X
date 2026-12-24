s="hello world!"
vowels=0
consonants=0
for ch in s:
    if ch.isalpha():
        if ch in "aeiouAEIOU":
            vowels+=1
        else:
            consonants+=1
print("vowels:", vowels)
print("consonants:", consonants)