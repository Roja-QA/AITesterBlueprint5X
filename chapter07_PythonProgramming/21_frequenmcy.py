import sys
tokens = sys.stdin.read().split()
n = int(tokens[0])
arr = [int(x) for x in tokens[1:1 + n]]

# Write your solution here

freq = {}    # element -> how many times it appears

# Count each element
for i in arr:
    if i in freq:
        freq[i] = freq[i] + 1
    else:
        freq[i] = 1

# Print in the required format, one line per element
for key in freq:
    print(f"{key} appears {freq[key]} times")