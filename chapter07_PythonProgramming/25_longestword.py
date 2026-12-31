words = input().split()           # split the sentence into words

# Write your solution here


if len(words) == 0:
    print("")                     # empty input: nothing to print
else:
    longest = words[0]            # assume the first word is the longest

    for word in words[1:]:
        if len(word) > len(longest):    # strictly longer → new longest
            longest = word

    print(longest)