sentence = input()
words=sentence.split()
result=""
for word in words:
    new_word=word[0].upper()+word[1:].lower()
    result=result+new_word+" "
print(result)